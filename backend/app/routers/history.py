from fastapi import APIRouter, Depends

from app.deps import get_current_user_id, get_repository
from app.models import HistoryItemSchema
from app.repo.base import Repo

router = APIRouter(tags=["history"])


@router.get("/history", response_model=list[HistoryItemSchema], response_model_by_alias=True)
async def list_history(
    user_id: str = Depends(get_current_user_id),
    repo: Repo = Depends(get_repository),
) -> list[HistoryItemSchema]:
    return repo.list_logs(user_id, limit=50)
