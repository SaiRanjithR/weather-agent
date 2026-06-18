# ruff: noqa
# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

import datetime
from zoneinfo import ZoneInfo

from google.adk.agents import Agent
from google.adk.apps import App
from google.adk.models import Gemini
from google.genai import types

import os
import google.auth
from google.auth.exceptions import DefaultCredentialsError
from dotenv import load_dotenv

load_dotenv()

try:
    _, project_id = google.auth.default()
    use_vertex = "True"
except DefaultCredentialsError:
    project_id = "local-project"
    use_vertex = "False"

# If we have an API key, default to Developer API (non-Vertex)
if os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"):
    use_vertex = "False"
    if os.environ.get("GEMINI_API_KEY") and not os.environ.get("GOOGLE_API_KEY"):
        os.environ["GOOGLE_API_KEY"] = os.environ["GEMINI_API_KEY"]

os.environ["GOOGLE_CLOUD_PROJECT"] = project_id
os.environ["GOOGLE_CLOUD_LOCATION"] = "global"
os.environ["GOOGLE_GENAI_USE_VERTEXAI"] = use_vertex


def get_weather(query: str) -> str:
    """Simulates a web search. Use it get information on weather.

    Args:
        query: A string containing the location to get weather information for.

    Returns:
        A string with the simulated weather information for the queried location.
    """
    if "sf" in query.lower() or "san francisco" in query.lower():
        return "It's 60 degrees and foggy."
    return "It's 90 degrees and sunny."


def get_current_time(timezone: str) -> str:
    """Gets the current time for a given IANA timezone identifier.

    Args:
        timezone: The IANA timezone database name, such as 'Asia/Kolkata', 'America/New_York', 'Europe/London', 'America/Los_Angeles'.

    Returns:
        A string with the current time in that timezone, or an error message if invalid.
    """
    try:
        tz = ZoneInfo(timezone)
        now = datetime.datetime.now(tz)
        return f"The current time in timezone {timezone} is {now.strftime('%Y-%m-%d %H:%M:%S %Z%z')}"
    except Exception as e:
        return f"Error: Invalid timezone database name '{timezone}'. Please make sure it is a valid IANA timezone identifier."


root_agent = Agent(
    name="root_agent",
    model=Gemini(
        model="gemini-2.5-flash-lite",
        retry_options=types.HttpRetryOptions(attempts=3),
    ),
    instruction="You are a helpful AI assistant designed to provide accurate and useful information.",
    tools=[get_weather, get_current_time],
)

app = App(
    root_agent=root_agent,
    name="app",
)
