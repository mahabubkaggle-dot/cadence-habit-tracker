# Cadence — Daily Habit & Progress Journal (MSSQL)

A daily habit tracker and progress journal backed by **Microsoft SQL Server (MSSQL)** with automatic fallback to `localStorage` if opened offline as a static file.

## Setup

1. **Create the MSSQL database** in SQL Server Management Studio (SSMS) or `sqlcmd`:
   ```sql
   CREATE DATABASE CadenceHabits;
   ```
   *(Tables in `schema.sql` are created automatically on server startup, or you can run `schema.sql` manually.)*

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set your SQL Server credentials:
   ```env
   PORT=4173
   DB_SERVER=localhost
   DB_PORT=1433
   DB_DATABASE=CadenceHabits
   DB_USER=sa
   DB_PASSWORD=YourStrong!Passw0rd
   DB_ENCRYPT=false
   DB_TRUST_SERVER_CERTIFICATE=true
   ```

3. **Install dependencies & start the server**:
   ```powershell
   npm install
   npm start
   ```

4. Open `http://localhost:4173` in your browser.
