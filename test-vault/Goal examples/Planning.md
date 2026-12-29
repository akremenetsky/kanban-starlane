# Goal examples

In the project test vault, use **Goal examples** as the planning folder.
Open **Goals** and record a feedback score of 5, then 2.5. Check the range
indicator after each edit. Edit the milestone review and verify that the
original completion date stays February 10, 2025.

```starlane-planning
{
  "version": 1,
  "links": [],
  "areas": [
    {
      "id": "product",
      "name": "Product",
      "icon": "✦",
      "color": "#4285de"
    }
  ],
  "goals": [
    {
      "areaId": "product",
      "period": {
        "start": "2025-01-01"
      },
      "measurements": [],
      "id": "rating",
      "outcome": "Keep feedback scores between 3 and 5",
      "status": "maintenance",
      "metric": {
        "kind": "maintenance",
        "min": 3,
        "max": 5
      }
    },
    {
      "areaId": "product",
      "period": {
        "start": "2025-01-01"
      },
      "measurements": [],
      "id": "release",
      "outcome": "Publish the first edition",
      "status": "achieved",
      "metric": {
        "kind": "milestone",
        "achievedOn": "2025-02-10"
      },
      "review": {
        "reason": "Published the first edition."
      }
    }
  ],
  "weeks": [],
  "days": [],
  "reviews": []
}
```
