import boto3
from moto import mock_aws

from app.models import (
    LateMessageSchema,
    MessageStatus,
    RulesSchema,
)
from app.repo.dynamo import DynamoRepo
from engine.types import Mode


def _create_table() -> None:
    client = boto3.client("dynamodb", region_name="ap-south-1")
    client.create_table(
        TableName="safarsaathi-test",
        BillingMode="PAY_PER_REQUEST",
        AttributeDefinitions=[
            {"AttributeName": "PK", "AttributeType": "S"},
            {"AttributeName": "SK", "AttributeType": "S"},
            {"AttributeName": "GSI1PK", "AttributeType": "S"},
            {"AttributeName": "GSI1SK", "AttributeType": "S"},
        ],
        KeySchema=[
            {"AttributeName": "PK", "KeyType": "HASH"},
            {"AttributeName": "SK", "KeyType": "RANGE"},
        ],
        GlobalSecondaryIndexes=[
            {
                "IndexName": "GSI1",
                "KeySchema": [
                    {"AttributeName": "GSI1PK", "KeyType": "HASH"},
                    {"AttributeName": "GSI1SK", "KeyType": "RANGE"},
                ],
                "Projection": {"ProjectionType": "ALL"},
            }
        ],
    )


@mock_aws
def test_dynamo_repo_crud_and_single_use_token() -> None:
    _create_table()
    repo = DynamoRepo(table_name="safarsaathi-test", region="ap-south-1")

    rules = RulesSchema(
        max_budget_inr=350,
        preferred_modes=[Mode.METRO],
        avoid_modes=[Mode.CAB],
        buffer_min=10,
        max_walk_min=15,
        rain_avoid_two_wheeler=True,
        voice_enabled=True,
        home_label="JSS hostel",
    )
    repo.put_rules("u1", rules)
    loaded = repo.get_rules("u1")
    assert loaded.max_budget_inr == 350
    assert loaded.avoid_modes == [Mode.CAB]

    msg = LateMessageSchema(
        msg_id="msg-1",
        trip_id="trip-1",
        to="prof@example.edu",
        subject="Running late",
        body="Sorry, late by 10 min",
        status=MessageStatus.PENDING_APPROVAL,
        minutes_late=10,
    )
    repo.put_message("u1", msg)
    assert repo.get_message("msg-1") is not None
    assert repo.get_pending_message("u1") is not None

    assert repo.mark_token_used("tok-abc") is True
    assert repo.mark_token_used("tok-abc") is False

    repo.append_log("u1", "trip.planned", "Metro chosen")
    logs = repo.list_logs("u1")
    assert len(logs) == 1
    assert logs[0].action == "trip.planned"
