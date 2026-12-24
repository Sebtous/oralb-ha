"""Oral-B Live: hybrid passive/active integration for Oral-B toothbrushes."""

from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_ADDRESS, Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

from .const import (
    CONF_CAPTURE_MOTION,
    CONF_CONNECTION_MODE,
    CONF_HISTORY_FALLBACK_SECONDS,
    CONF_MIN_PRESSURE_COVERAGE,
    CONF_PROFILE,
    CONF_SESSION_PROCESSOR,
    DEFAULT_CONNECTION_MODE,
    DEFAULT_HISTORY_FALLBACK_SECONDS,
    DEFAULT_MIN_PRESSURE_COVERAGE,
    DOMAIN,
)
from .coordinator import OralBLiveCoordinator
from .processing import PROCESSORS
from .services import async_setup_services

PLATFORMS: list[Platform] = [Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register actions once, independent of the number of handles."""
    async_setup_services(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Oral-B Live from a config entry."""
    address: str = entry.data[CONF_ADDRESS]
    mode: str = entry.options.get(CONF_CONNECTION_MODE, DEFAULT_CONNECTION_MODE)
    coordinator = OralBLiveCoordinator(
        hass, address, entry.title, mode,
        capture_motion=entry.options.get(CONF_CAPTURE_MOTION, False),
        history_fallback_seconds=entry.options.get(
            CONF_HISTORY_FALLBACK_SECONDS, DEFAULT_HISTORY_FALLBACK_SECONDS
        ),
        min_pressure_coverage=entry.options.get(
            CONF_MIN_PRESSURE_COVERAGE, DEFAULT_MIN_PRESSURE_COVERAGE
        ),
        profile=entry.options.get(CONF_PROFILE) or None,
        processor=PROCESSORS.get(entry.options.get(CONF_SESSION_PROCESSOR, "summary_only")),
    )
    await coordinator.async_initialize_history()
    coordinator.async_start()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    return True


async def _async_options_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Reload the entry when the connection mode changes."""
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    coordinator: OralBLiveCoordinator = hass.data[DOMAIN][entry.entry_id]
    coordinator.publish_stopped_session()
    if unload_ok := await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        hass.data[DOMAIN].pop(entry.entry_id)
        await coordinator.async_stop()
    return unload_ok
