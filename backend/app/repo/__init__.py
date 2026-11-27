from functools import lru_cache

from app.repo.base import Repo
from app.repo.dynamo import DynamoRepo
from app.repo.memory import MemoryRepo
from app.services.approval import set_used_token_store
from app.settings import Settings, get_settings


@lru_cache(maxsize=1)
def _singleton_repo(use_dynamo: bool, ddb_table: str, aws_region: str) -> Repo:
    repo: Repo = DynamoRepo(ddb_table, aws_region) if use_dynamo else MemoryRepo()
    set_used_token_store(repo)
    return repo


def get_repo(settings: Settings | None = None) -> Repo:
    cfg = settings or get_settings()
    return _singleton_repo(cfg.use_dynamo, cfg.ddb_table, cfg.aws_region)
