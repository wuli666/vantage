import json
import sys

from agent_service.runtime import run_agent_action


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"status": "blocked", "reason": "Missing payload"}))
        return 1

    payload = json.loads(sys.argv[1])
    result = run_agent_action(payload)
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
