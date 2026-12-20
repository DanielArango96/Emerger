import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.core.errors import ConflictError, NotFoundError
from app.main import create_app


class Item(BaseModel):
    name: str


@pytest.fixture
def app() -> FastAPI:
    application = create_app()

    @application.get("/_test/not-found")
    def not_found() -> None:
        raise NotFoundError("Product not found")

    @application.get("/_test/conflict")
    def conflict() -> None:
        raise ConflictError("Email already registered", details={"field": "email"})

    @application.get("/_test/boom")
    def boom() -> None:
        raise RuntimeError("secret internal detail")

    @application.post("/_test/items")
    def create_item(item: Item) -> Item:
        return item

    return application


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    return TestClient(app)


def test_business_error_uses_uniform_format(client: TestClient) -> None:
    response = client.get("/_test/not-found")

    assert response.status_code == 404
    body = response.json()
    assert body["code"] == "not_found"
    assert body["message"] == "Product not found"
    assert body["details"] is None
    assert body["request_id"] == response.headers["X-Request-ID"]


def test_business_error_can_carry_details(client: TestClient) -> None:
    response = client.get("/_test/conflict")

    assert response.status_code == 409
    body = response.json()
    assert body["code"] == "conflict"
    assert body["details"] == {"field": "email"}


def test_unknown_api_route_returns_uniform_not_found(client: TestClient) -> None:
    response = client.get("/api/v1/unknown")

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_wrong_method_returns_uniform_405(client: TestClient) -> None:
    response = client.post("/health")

    assert response.status_code == 405
    assert response.json()["code"] == "method_not_allowed"


def test_validation_error_lists_fields_without_echoing_input(
    client: TestClient,
) -> None:
    response = client.post("/_test/items", json={"name": 123})

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "validation_error"
    assert body["details"][0]["loc"] == ["body", "name"]
    assert "input" not in body["details"][0]


def test_unexpected_error_hides_internal_details(app: FastAPI) -> None:
    client = TestClient(app, raise_server_exceptions=False)

    response = client.get("/_test/boom")

    assert response.status_code == 500
    body = response.json()
    assert body["code"] == "internal_error"
    assert "secret internal detail" not in response.text
    assert body["request_id"] == response.headers["X-Request-ID"]


def test_valid_incoming_request_id_is_echoed(client: TestClient) -> None:
    response = client.get(
        "/_test/not-found", headers={"X-Request-ID": "trace-12345678"}
    )

    assert response.headers["X-Request-ID"] == "trace-12345678"


def test_invalid_incoming_request_id_is_replaced(client: TestClient) -> None:
    response = client.get("/_test/not-found", headers={"X-Request-ID": "bad id!"})

    assert response.headers["X-Request-ID"] != "bad id!"
    assert len(response.headers["X-Request-ID"]) == 32


def test_each_request_gets_a_distinct_request_id(client: TestClient) -> None:
    first = client.get("/_test/not-found").headers["X-Request-ID"]
    second = client.get("/_test/not-found").headers["X-Request-ID"]

    assert first != second
