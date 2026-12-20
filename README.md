# LiftLog backend

LiftLog is a small backend for tracking gym workouts. It keeps a list of exercises, grouped by split day (Push / Pull / Legs / Arms / Upper), and a workout record for every exercise performed, and computes the last performance, personal best and record count of each exercise on read.

There is no login: everyone works with one shared data set. Data is stored as JSON files, one file per object, in `dao/storage/`.

## Running

Requires Node.js 22 or newer.

```sh
npm install
npm start      # http://localhost:8000
npm run dev    # restarts on file changes
npm test
```

Environment variables:

- `PORT`: port to listen on, default `8000`
- `STORAGE_DIR`: where the JSON files are kept, default `dao/storage`

## Data

**exercise**

| Field | Type |
| --- | --- |
| `id` | 32 hex characters, generated |
| `name` | string, 1–60 characters, unique within a split day (case-insensitive) |
| `splitDay` | `Push`, `Pull`, `Legs`, `Arms` or `Upper` |
| `note` | optional string, max 200 characters |
| `createdAt` | ISO date-time, generated |

**workoutRecord**

| Field | Type |
| --- | --- |
| `id` | 32 hex characters, generated |
| `exerciseId` | id of an existing exercise |
| `date` | `YYYY-MM-DD`, not in the future, defaults to today |
| `sets` | integer 1–20 |
| `reps` | integer 1–100, reps per set |
| `weight` | number 0–500 kg in steps of 0.5, `0` means bodyweight |
| `note` | optional string, max 200 characters |
| `createdAt` | ISO date-time, generated |

## API

GET commands read their input from the query string, POST commands from a JSON body.

| Command | Request | Input (* required) |
| --- | --- | --- |
| exercise/create | `POST /exercise/create` | `name`*, `splitDay`*, `note` |
| exercise/get | `GET /exercise/get` | `id`* |
| exercise/list | `GET /exercise/list` | `splitDay` |
| exercise/update | `POST /exercise/update` | `id`*, `name`, `splitDay`, `note` (at least one) |
| exercise/delete | `POST /exercise/delete` | `id`* |
| workoutRecord/create | `POST /workoutRecord/create` | `exerciseId`*, `date`, `sets`*, `reps`*, `weight`*, `note` |
| workoutRecord/get | `GET /workoutRecord/get` | `id`* |
| workoutRecord/list | `GET /workoutRecord/list` | `exerciseId`, `dateFrom`, `dateTo` |
| workoutRecord/update | `POST /workoutRecord/update` | `id`*, `exerciseId`, `date`, `sets`, `reps`, `weight`, `note` (at least one) |
| workoutRecord/delete | `POST /workoutRecord/delete` | `id`* |

- `exercise/get` and `exercise/list` add `recordCount`, `lastRecord` and `personalBest` to each exercise. On a personal best tie the earliest date wins.
- `workoutRecord/create` returns `isPersonalBest: true` when the weight is higher than every earlier record of the exercise.
- `workoutRecord/list` is sorted by date, newest first. `dateFrom` and `dateTo` are inclusive.
- Sending `note: ""` in an update removes the note.
- An exercise that still has workout records cannot be deleted.
- Delete commands return `{}`.

### Responses and errors

A successful response is the requested data. Keys a command does not support are ignored and reported in a `warnings` array, which is only present when there is at least one warning:

```json
{
  "id": "8f3c2a1b9e4d7f60a1b2c3d4e5f60718",
  "name": "Squat",
  "splitDay": "Legs",
  "createdAt": "2026-11-22T14:30:00.000Z",
  "warnings": [
    {
      "code": "exercise/create/unsupportedKeys",
      "message": "DtoIn contains unsupported keys.",
      "params": { "unsupportedKeyList": ["$.foo"] }
    }
  ]
}
```

An error response is a flat object with the error code, a message and its parameters, plus `warnings` if any were collected before the error:

```json
{
  "code": "exercise/delete/exerciseHasWorkoutRecords",
  "message": "Exercise has workout records and cannot be deleted.",
  "params": { "id": "8f3c2a1b9e4d7f60a1b2c3d4e5f60718", "workoutRecordCount": 24 }
}
```

Invalid input returns `<command>/invalidDtoIn` with `invalidTypeKeyMap`, `invalidValueKeyMap` and `missingKeyMap` in `params`.

Status codes: `400` invalid input or a broken business rule, `404` the object does not exist, `500` unexpected error.

## Examples

Create an exercise:

```sh
curl -X POST localhost:8000/exercise/create \
  -H "Content-Type: application/json" \
  -d '{"name": "Bench Press", "splitDay": "Push", "note": "30° incline"}'
```

Log a workout record for it (the date defaults to today):

```sh
curl -X POST localhost:8000/workoutRecord/create \
  -H "Content-Type: application/json" \
  -d '{"exerciseId": "8f3c2a1b9e4d7f60a1b2c3d4e5f60718", "sets": 4, "reps": 8, "weight": 80}'
```

List the Push exercises with their stats:

```sh
curl "localhost:8000/exercise/list?splitDay=Push"
```

```json
{
  "itemList": [
    {
      "id": "8f3c2a1b9e4d7f60a1b2c3d4e5f60718",
      "name": "Bench Press",
      "splitDay": "Push",
      "note": "30° incline",
      "createdAt": "2026-11-22T14:30:00.000Z",
      "recordCount": 1,
      "lastRecord": { "id": "c41d7e0a92b35f8e6d1a0b9c8e7f6a51", "date": "2026-11-22", "sets": 4, "reps": 8, "weight": 80 },
      "personalBest": { "weight": 80, "date": "2026-11-22" }
    }
  ]
}
```

## Project structure

```
app.js        Express app, routers, 404 and error handler
controller/   routes for /exercise and /workoutRecord
abl/          one file per command: dtoIn schema and business rules
dao/          JSON file storage
helpers/      dtoIn validation, error responses, stats, local date
test/         node:test + supertest
```
