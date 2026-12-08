import asyncio
import time
import logging
from typing import Optional, Dict, Any, List
from contextlib import asynccontextmanager

from ..config import TAB_BUDGET_LIMIT, DEADLOCK_TIMEOUT_SECONDS

logger = logging.getLogger("sys1.concurrency")


class InferenceMutexManager:
    """
    CPU Protection Governor for single-socket multi-model inference.
    Guarantees tev1:0.8b and qwen2.5-coder:1.5b never run in parallel on CPU.
    """
    def __init__(self):
        self._lock: Optional[asyncio.Lock] = None
        self.current_holder: Optional[str] = None
        self.current_pid: Optional[int] = None
        self.locked_at: Optional[float] = None
        self.waiters: int = 0
        self.contention_history: List[Dict[str, Any]] = []

    def get_lock(self) -> asyncio.Lock:
        if self._lock is None:
            self._lock = asyncio.Lock()
        return self._lock

    @property
    def is_locked(self) -> bool:
        return self.get_lock().locked()

    @property
    def wait_duration(self) -> float:
        if self.locked_at is not None:
            return time.time() - self.locked_at
        return 0.0

    @asynccontextmanager
    async def acquire(self, holder_id: str = "generic_task", pid: Optional[int] = None):
        self.waiters += 1
        wait_start = time.time()
        lock = self.get_lock()
        acquired = False
        try:
            logger.debug(f"[InferenceMutex] Task '{holder_id}' (PID: {pid}) waiting for lock... (queue: {self.waiters})")
            await lock.acquire()
            acquired = True
        finally:
            self.waiters = max(0, self.waiters - 1)

        try:
            wait_time = time.time() - wait_start
            self.current_holder = holder_id
            self.current_pid = pid
            self.locked_at = time.time()
            logger.debug(f"[InferenceMutex] Lock acquired by '{holder_id}' (PID: {pid}) after {wait_time*1000:.1f}ms")
            yield self
        finally:
            hold_time = (time.time() - self.locked_at) if self.locked_at else 0.0
            self.current_holder = None
            self.current_pid = None
            self.locked_at = None
            if acquired:
                try:
                    lock.release()
                except RuntimeError:
                    pass
            logger.debug(f"[InferenceMutex] Lock released by '{holder_id}' after {hold_time*1000:.1f}ms")

    def get_metrics(self) -> Dict[str, Any]:
        return {
            "state": "LOCKED" if self.is_locked else "IDLE",
            "holder": self.current_holder,
            "pid": self.current_pid,
            "hold_seconds": round(self.wait_duration, 2),
            "waiters": self.waiters,
        }


class TabBudgetSemaphoreManager:
    """
    Governs Chromium tab lifecycle under 8-16 GB RAM constraints.
    Enforces maximum 3 active tabs with automatic LRU eviction.
    """
    def __init__(self, limit: int = TAB_BUDGET_LIMIT):
        self.limit = limit
        self._semaphore: Optional[asyncio.BoundedSemaphore] = None
        self.active_tabs: Dict[str, Dict[str, Any]] = {}
        self._lock: Optional[asyncio.Lock] = None

    def get_semaphore(self) -> asyncio.BoundedSemaphore:
        if self._semaphore is None:
            self._semaphore = asyncio.BoundedSemaphore(self.limit)
        return self._semaphore

    def get_lock(self) -> asyncio.Lock:
        if self._lock is None:
            self._lock = asyncio.Lock()
        return self._lock

    @property
    def active_count(self) -> int:
        return len(self.active_tabs)

    async def acquire_tab(
        self,
        tab_id: str,
        url: str,
        title: str,
        pid: int,
        browser_page: Any = None,
        on_evict = None,
    ) -> Dict[str, Any]:
        async with self.get_lock():
            # If at capacity, evict the oldest idle tab
            if len(self.active_tabs) >= self.limit:
                oldest_key = min(self.active_tabs.keys(), key=lambda k: self.active_tabs[k].get("last_accessed", 0))
                evicted_tab = self.active_tabs.pop(oldest_key)
                logger.warning(
                    f"[TabSemaphore] Evicting oldest tab '{evicted_tab.get('title')}' "
                    f"(PID: {evicted_tab.get('pid')}) to respect TabSemaphore limit [{self.limit}]"
                )
                if on_evict:
                    try:
                        await on_evict(evicted_tab)
                    except Exception as e:
                        logger.error(f"[TabSemaphore] Error in eviction callback: {e}")
            else:
                await self.get_semaphore().acquire()

            tab_info = {
                "tab_id": tab_id,
                "url": url,
                "title": title,
                "pid": pid,
                "browser_page": browser_page,
                "opened_at": time.time(),
                "last_accessed": time.time(),
                "status": "active",
            }
            self.active_tabs[tab_id] = tab_info
            logger.info(f"[TabSemaphore] Tab '{title}' staged (PID: {pid}). Active tabs: [{len(self.active_tabs)}/{self.limit}]")
            return tab_info

    async def release_tab(self, tab_id: str) -> Optional[Dict[str, Any]]:
        async with self.get_lock():
            if tab_id in self.active_tabs:
                tab_info = self.active_tabs.pop(tab_id)
                try:
                    self.get_semaphore().release()
                except ValueError:
                    pass
                logger.info(f"[TabSemaphore] Released tab '{tab_info.get('title')}'. Remaining: [{len(self.active_tabs)}/{self.limit}]")
                return tab_info
            return None

    async def touch_tab(self, tab_id: str):
        async with self.get_lock():
            if tab_id in self.active_tabs:
                self.active_tabs[tab_id]["last_accessed"] = time.time()

    async def preempt_tab(self, tab_id: str, reason: str = "deadlock_preemption") -> Optional[Dict[str, Any]]:
        async with self.get_lock():
            if tab_id in self.active_tabs:
                tab = self.active_tabs[tab_id]
                tab["status"] = "preempted"
                tab["preempt_reason"] = reason
                try:
                    self.get_semaphore().release()
                except ValueError:
                    pass
                logger.warning(f"[TabSemaphore] Preempted tab '{tab.get('title')}' (PID: {tab.get('pid')}) for: {reason}")
                return tab
            return None

    def get_metrics(self) -> Dict[str, Any]:
        count = len(self.active_tabs)
        pids = [t["pid"] for t in self.active_tabs.values() if "pid" in t]
        return {
            "used": count,
            "total": self.limit,
            "formatted": f"[{count}/{self.limit}]",
            "pids": pids,
            "tabs": [
                {
                    "tab_id": t["tab_id"],
                    "title": t["title"],
                    "url": t["url"],
                    "pid": t["pid"],
                    "status": t.get("status", "active"),
                }
                for t in self.active_tabs.values()
            ],
        }


# Global Singletons
inference_mutex_manager = InferenceMutexManager()
tab_semaphore_manager = TabBudgetSemaphoreManager(TAB_BUDGET_LIMIT)
InferenceMutex = inference_mutex_manager.get_lock
TabBudgetSemaphore = tab_semaphore_manager.get_semaphore

