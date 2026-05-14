# Automated Chess Analytics Pipeline

This project aims to build a robust ELT pipeline that ingests raw PGN game data, parses it, and structures it into a relational format to power an opening recommendation engine.

## Problem Context
The goal is to move beyond standard datasets and build a data pipeline handling complex, nested game data (PGNs). The final product will allow a user to search for a specific opponent's username, analyze their historical games, and recommend an opening (as White or Black) that maximizes winning chances against them based on their past vulnerabilities.

## Architecture

We will implement a modern data stack:
*   **Orchestration**: Apache Airflow (running locally via Docker) to schedule daily extractions.
*   **Extraction & Load (EL)**: Python scripts utilizing the `chess` library to fetch games via the Lichess API, parse the PGNs into semi-structured JSON/tabular format, and load them into the Data Warehouse.
*   **Data Warehouse**: PostgreSQL (local via Docker) to store the raw and transformed data.
*   **Transformation (T)**: `dbt` (Data Build Tool) to transform the raw ingested data into clean, relational tables (Fact & Dimension tables) and calculate metrics (e.g., win rates by opening, blunder frequencies).
*   **Presentation / Visualization**: A lightweight Streamlit app or Next.js web application connected to the database where users can search for an opponent and view the recommended openings.

---

## Proposed Changes & Phased Implementation

### Phase 1: Infrastructure Setup
*   **Docker Compose**: Set up a `docker-compose.yml` to spin up PostgreSQL and Apache Airflow.
*   **dbt Initialization**: Initialize a dbt project connected to the PostgreSQL database.

### Phase 2: Data Extraction & Loading (Airflow DAG)
*   **Lichess API Client**: Write a Python script to fetch the latest games for given target players.
*   **PGN Parsing**: While pure SQL parsing of PGN strings is nearly impossible, we will use Python's `python-chess` library during the extraction phase to extract key metadata (Opening name, ECO, Result, termination type) and flatten the data before loading it into a raw `raw_games` table in PostgreSQL.
*   **Airflow Orchestration**: Wrap the extraction script into an Airflow DAG that can run daily.

### Phase 3: Data Transformation (dbt)
*   **Staging Models (`stg_games`)**: Clean raw columns, cast data types, handle missing values.
*   **Marts Models**:
    *   `dim_players`: Unique players and their aggregated global stats.
    *   `dim_openings`: Catalog of openings (ECO codes, names).
    *   `fct_player_openings`: Aggregated performance of specific players in specific openings (games played, win rate, average opponent rating).
*   **Recommendation Logic**: Build a SQL view (`recommendation_engine`) that joins the facts to highlight openings where the target opponent has the lowest win rate or highest blunder rate.

### Phase 4: Application / Dashboard
*   Develop a user interface where a user inputs an opponent's username.
*   The application queries the transformed dbt tables to serve a report on what openings to play to maximize winning chances.

---

## User Review Required

> [!IMPORTANT]
> Please review the architecture choices. I propose using **PostgreSQL** as the data warehouse and **Docker** to run Airflow and Postgres locally to keep the setup self-contained without needing cloud credentials immediately.

> [!NOTE]
> I propose parsing the complex PGN text in **Python** (during the Airflow extraction task) rather than in dbt. While dbt is great for transformations, parsing algebraic chess notation inside standard PostgreSQL SQL is extremely inefficient and complex. Python is much better suited for this.

## Open Questions

> [!WARNING]
> 1. Which chess platform's API would you like to target initially? (e.g., Lichess or Chess.com). Lichess has a very open API for downloading PGNs.
> 2. For the final visualization, would you prefer a **Streamlit** dashboard (Python-based, very fast to build for data apps) or a custom **Next.js/React** web app?
> 3. Do you have Docker installed on your Mac to run the Airflow and Postgres instances?

## Verification Plan

### Automated Tests
*   Run dbt tests (`dbt test`) to ensure data integrity (unique keys, non-null constraints) in the transformed tables.
*   Unit test the Python PGN parser to ensure it accurately extracts metadata from complex PGNs.

### Manual Verification
*   Trigger the Airflow DAG manually and verify that the raw tables in Postgres are populated.
*   Search for a known player in the final dashboard and verify that the opening recommendations make sense based on their Lichess profile.
