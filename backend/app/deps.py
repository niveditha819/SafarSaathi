from app.agent.llm import LlmClient
from app.agent.mcp_clients import McpHub, get_mcp_hub
from app.agent.orchestrator import Orchestrator
from app.repo import get_repo
from app.repo.base import Repo

DEFAULT_USER_ID = "demo-user"


def get_current_user_id() -> str:
    return DEFAULT_USER_ID


def get_repository() -> Repo:
    return get_repo()


def get_hub() -> McpHub:
    return get_mcp_hub()


def get_orchestrator() -> Orchestrator:
    return Orchestrator(repo=get_repo(), hub=get_mcp_hub(), llm=LlmClient())
