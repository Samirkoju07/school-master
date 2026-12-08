from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.exc import IntegrityError
from typing import List
import uuid

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser
from app.engines.workflow.models import WorkflowRule
from app.engines.workflow.schemas import WorkflowRuleCreate, WorkflowRuleUpdate, WorkflowRuleResponse

router = APIRouter()

@router.post("", response_model=WorkflowRuleResponse, status_code=status.HTTP_201_CREATED)
async def create_workflow_rule(
    data: WorkflowRuleCreate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
):
    try:
        rule = WorkflowRule(**data.model_dump())
        rule.created_by = current_user.id
        db.add(rule)
        await db.commit()
        await db.refresh(rule)
        return rule
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Database integrity error")

@router.get("", response_model=List[WorkflowRuleResponse])
async def list_workflow_rules(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
    skip: int = 0,
    limit: int = 100
):
    result = await db.execute(
        select(WorkflowRule).where(WorkflowRule.is_deleted == False).offset(skip).limit(limit)
    )
    return result.scalars().all()

@router.get("/{rule_id}", response_model=WorkflowRuleResponse)
async def get_workflow_rule(
    rule_id: uuid.UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(WorkflowRule).where(WorkflowRule.id == rule_id, WorkflowRule.is_deleted == False)
    )
    rule = result.scalars().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Workflow rule not found")
    return rule

@router.patch("/{rule_id}", response_model=WorkflowRuleResponse)
async def update_workflow_rule(
    rule_id: uuid.UUID,
    data: WorkflowRuleUpdate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(WorkflowRule).where(WorkflowRule.id == rule_id, WorkflowRule.is_deleted == False)
    )
    rule = result.scalars().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Workflow rule not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(rule, key, value)
    
    rule.updated_by = current_user.id

    try:
        await db.commit()
        await db.refresh(rule)
        return rule
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Database integrity error")

@router.delete("/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workflow_rule(
    rule_id: uuid.UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(WorkflowRule).where(WorkflowRule.id == rule_id, WorkflowRule.is_deleted == False)
    )
    rule = result.scalars().first()
    if not rule:
        raise HTTPException(status_code=404, detail="Workflow rule not found")
    
    rule.soft_delete(deleted_by=current_user.id)
    await db.commit()
    return None
