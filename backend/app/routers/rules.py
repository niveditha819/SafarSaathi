from fastapi import APIRouter, Depends

from app.deps import get_current_user_id, get_repository
from app.models import RulesSchema
from app.repo.base import Repo

router = APIRouter(tags=["rules"])


@router.get("/rules", response_model=RulesSchema, response_model_by_alias=True)
async def get_rules(
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> RulesSchema:
    return repo.get_rules(user_id)


@router.put("/rules", response_model=RulesSchema, response_model_by_alias=True)
async def put_rules(
    rules: RulesSchema,
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> RulesSchema:
    saved = repo.put_rules(user_id, rules)
    repo.append_log(
        user_id,
        "rules.updated",
        f"Budget ₹{saved.max_budget_inr}, buffer {saved.buffer_min} min, "
        f"walk {saved.max_walk_min} min",
    )
    return saved
