import asyncio
import sys
import os
from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).parent.parent))

from backend.plugins.decision_plugin import decision_plugin
from backend.plugins.generator_plugin import generator_plugin
from backend.plugins.calendar_plugin import calendar_plugin
from backend.plugins.browser_plugin import browser_plugin
from backend.plugins.code_lint_plugin import code_lint_plugin
from backend.harness.concurrency import tab_semaphore_manager, inference_mutex_manager
from backend.harness.journal import action_journal
from backend.harness.sentinel import sentinel_daemon
from backend.skills import skills_registry
from backend.mcp import mcp_manager
from backend.agent_registry import agent_registry


async def run_tests():
    print("=== Testing System One Mini OS Kernel ===")

    # 1. Test System-1 Intent Classification
    print("\n[1] Testing System-1 Intent Routing (tev1:0.8b)...")
    res1 = await decision_plugin.classify_intent("/draw websocket handshake")
    print(f"  Result: {res1['intent']} (Worker: {res1['worker']}, Latency: {res1['latency_ms']}ms)")
    assert res1["intent"] == "diagram"

    res2 = await decision_plugin.classify_intent("Fetch today's schedule and stage my 10 AM Sprint Review")
    print(f"  Result: {res2['intent']} (Worker: {res2['worker']}, Latency: {res2['latency_ms']}ms)")
    assert res2["intent"] == "calendar_stage"

    res3 = await decision_plugin.classify_intent("Check this C code for memory leaks or syntax errors")
    print(f"  Result: {res3['intent']} (Worker: {res3['worker']}, Latency: {res3['latency_ms']}ms)")
    assert res3["intent"] == "code_fix"

    # 2. Test System-2 Mermaid Diagram Generation
    print("\n[2] Testing System-2 Mermaid Generation (qwen2.5-coder:1.5b)...")
    diag = await generator_plugin.generate_mermaid("Create a sequence diagram showing client connecting to WebSocket")
    print(f"  Summary: {diag['summary']}")
    print(f"  Mermaid length: {len(diag['mermaid'])} chars")
    assert "sequenceDiagram" in diag["mermaid"]

    # 3. Test C Code Diagnostics & Patching
    print("\n[3] Testing C Code Diagnostics & Patching...")
    c_buggy = "int main() {\n    char *buf = malloc(100)\n    return 0;\n}"
    diag_c = await code_lint_plugin.lint_c_code(c_buggy, card_id="c_1")
    print(f"  Detected Defect: {diag_c['defect']} - {diag_c['message']}")
    assert diag_c["has_defect"] is True

    fix_c = await code_lint_plugin.fix_c_code(c_buggy, defect=diag_c["defect"], card_id="c_1")
    print(f"  Repaired Code:\n{fix_c['repaired_code']}")
    print(f"  Summary: {fix_c['summary']}")
    assert "#include <stdlib.h>" in fix_c["repaired_code"]
    assert "free(" in fix_c["repaired_code"]

    # 4. Test Action Journal & Rollback
    print("\n[4] Testing Action Journal & Non-Destructive Rollback...")
    recent = action_journal.get_recent_entries(5)
    print(f"  Recent entries in journal: {len(recent)}")
    rollback_res = action_journal.rollback_latest(action_type="code_fix")
    print(f"  Rollback Result: {rollback_res['summary']}")
    assert rollback_res is not None
    assert rollback_res["compensation"]["original_code"] == c_buggy

    # 5. Test Calendar & Autonomous Tab Pre-Warming under TabBudgetSemaphore(3)
    print("\n[5] Testing Google Calendar Timeline Ingestion & Tab Semaphore (3 tabs max)...")
    events = await calendar_plugin.sync_events()
    print(f"  Initial default events: {len(events)}")
    if len(events) < 2:
        calendar_plugin.add_custom_event({"id": "evt_test_1", "title": "Sprint Review", "user_email": "test@gmail.com"})
        calendar_plugin.add_custom_event({"id": "evt_test_2", "title": "Arch Sync", "user_email": "test@gmail.com"})
        events = calendar_plugin.cached_events
    assert len(events) >= 2

    # Stage meeting
    staged = await browser_plugin.stage_meeting(events[0])
    print(f"  Staged: {staged['summary']} (PID: {staged['pid']})")
    sem_status = tab_semaphore_manager.get_metrics()
    print(f"  Tab Semaphore State: {sem_status['formatted']} (Active: {sem_status['used']})")
    assert sem_status["used"] <= 3

    # Test eviction: stage more to fill up 3 permits
    staged2 = await browser_plugin.stage_meeting(events[1])
    sem_status2 = tab_semaphore_manager.get_metrics()
    print(f"  After 2nd staging: {sem_status2['formatted']}")
    assert sem_status2["used"] <= 3

    # 6. Test Anti-Ostrich Deadlock Sentinel
    print("\n[6] Testing Anti-Ostrich Deadlock Sentinel Preemption...")
    deadlock_res = await sentinel_daemon.simulate_deadlock()
    print(f"  Sentinel Resolution: {deadlock_res['summary']}")
    print(f"  Badge: {deadlock_res['badge_transition']}")
    assert "Resolved resource conflict" in deadlock_res["summary"]

    # 7. Test Claude-style Skills System
    print("\n[7] Testing Claude Agent Skills Registry...")
    skills = skills_registry.list_skills()
    print(f"  Loaded {len(skills)} skills:")
    for sk in skills:
        print(f"   • {sk['name']} (ID: {sk['skill_id']}, Steps: {len(sk['steps'])})")
    assert len(skills) >= 4
    c_repair = skills_registry.get_skill("c-code-repair")
    assert c_repair is not None
    assert len(c_repair.steps) >= 5

    # 8. Test MCP Connectors (Google Calendar for specific Gmail user)
    print("\n[8] Testing Model Context Protocol (MCP) Hub & Google Calendar Connector...")
    connectors = mcp_manager.list_connectors()
    print(f"  Active MCP Connectors: {[c['name'] for c in connectors]}")
    assert any(c["name"] == "google-calendar-mcp" for c in connectors)

    target_gmail = "alice.engineer@gmail.com"
    mcp_events = await mcp_manager.call_tool(
        "google-calendar-mcp",
        "fetch_calendar_events",
        {"user_email": target_gmail, "max_results": 3}
    )
    print(f"  Fetched {mcp_events['events_count']} events for empty user: {mcp_events['user_email']}")
    assert mcp_events["user_email"] == target_gmail
    assert mcp_events["status"] == "success"
    assert isinstance(mcp_events["events"], list)

    # 9. Test Agent Registry & Dynamic Agent Creation
    print("\n[9] Testing Agent Hierarchy & Dynamic Agent Creation (+ button)...")
    initial_agents = agent_registry.list_agents()
    print(f"  Default Agents on Canvas ({len(initial_agents)}): {[a['name'] for a in initial_agents]}")
    assert any(a["is_ceo"] is True for a in initial_agents)

    # Simulate user clicking '+' button to create an agent
    custom_agent = agent_registry.create_custom_agent(
        name="🛡️ Security Auditor",
        role="Performs AST static analysis for buffer overflows and credential leaks",
        model="qwen2.5-coder:7b",
        skills=["c-code-repair"],
        color_theme="emerald",
    )
    print(f"  Created Custom Agent: {custom_agent.name} (ID: {custom_agent.agent_id}) at (x={custom_agent.x}, y={custom_agent.y})")
    assert custom_agent.agent_id in agent_registry.agents

    print("\n✓ ALL CORE FEATURES + MCP + SKILLS + AGENT HIERARCHY VERIFIED CLEANLY!")


if __name__ == "__main__":
    asyncio.run(run_tests())

