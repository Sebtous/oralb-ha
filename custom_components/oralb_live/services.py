"""Device-scoped brushing history actions."""

from __future__ import annotations

import voluptuous as vol
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import config_validation as cv, entity_registry as er

from .const import DOMAIN
from .coordinator import OralBLiveCoordinator
from .history import HISTORY_LIMIT

_DEVICE = vol.Schema({vol.Required("device_id"): cv.string})
_QUERY = _DEVICE.extend({
    vol.Optional("limit", default=10): vol.All(vol.Coerce(int), vol.Range(min=1, max=HISTORY_LIMIT)),
    vol.Optional("session_id"): cv.string,
})
_CLEAR = _DEVICE.extend({vol.Required("confirm"): vol.All(bool, vol.In([True]))})


async def _resolve(
    hass: HomeAssistant, call: ServiceCall, *, admin: bool = False
) -> tuple[OralBLiveCoordinator, str | None]:
    user_id = call.context.user_id
    user = await hass.auth.async_get_user(user_id) if user_id else None
    if (user_id and user is None) or (admin and not (user and user.is_admin)):
        raise Unauthorized()
    registry = er.async_get(hass)
    for entry_id, coordinator in hass.data.get(DOMAIN, {}).items():
        entity_id = registry.async_get_entity_id(
            "sensor", DOMAIN, f"{coordinator.address}-last_session"
        )
        if entity_id is None:
            continue
        entry = registry.async_get(entity_id)
        if (
            entry is None or entry.device_id != call.data["device_id"]
            or entry.config_entry_id != entry_id or entry.disabled_by is not None
        ):
            continue
        if user and not user.permissions.check_entity(entity_id, POLICY_READ):
            raise Unauthorized(entity_id=entity_id)
        revision_id = registry.async_get_entity_id(
            "sensor", DOMAIN, f"{coordinator.address}-history_revision"
        )
        return coordinator, revision_id
    raise ServiceValidationError("Select a loaded Oral-B Live brush with Last session enabled.")


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Expose the current store without opening a Bluetooth connection."""

    async def get_sessions(call: ServiceCall) -> dict:
        coordinator, revision_id = await _resolve(hass, call)
        response = coordinator.history.query(call.data["limit"], call.data.get("session_id"))
        return {**response, "revision_entity_id": revision_id}

    async def clear_history(call: ServiceCall) -> None:
        coordinator, _ = await _resolve(hass, call, admin=True)
        await coordinator.async_clear_history()

    async def export_capture(call: ServiceCall) -> dict:
        coordinator, _ = await _resolve(hass, call, admin=True)
        capture = coordinator.export_capture()
        if capture is None:
            raise ServiceValidationError("No recent direct capture available. Check the motion option.")
        return {"capture": capture}

    hass.services.async_register(
        DOMAIN, "get_sessions", get_sessions, schema=_QUERY,
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN, "export_capture", export_capture, schema=_DEVICE,
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(DOMAIN, "clear_history", clear_history, schema=_CLEAR)
