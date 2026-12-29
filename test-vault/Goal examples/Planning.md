# Goal examples

In the project test vault, use **Goal examples** as the planning folder.
Open **Goals** and record a feedback score of 5, then 2.5. Check the range
indicator after each edit. Edit the milestone review and verify that the
original completion date stays February 10, 2025.

Open Check this week before adding a feedback measurement. The feedback
goal appears both without a weekly action and without a recent reading.
Set it as the outcome goal after carrying the cards to clear the first warning.

In Week, expand Reconsider last week. Carry the release outcome and check
that the cards from Epics and Marketing appear together in Pin week.

Look for the blue Product marker on each goal. Create another Product goal,
select Month and change the reference date to preview the calendar boundaries.

Look under Publish the first edition for the defects goal. Edit the publication
goal and verify that its child is absent from the parent choices.

Review the defects goal. Zero defects beats the target of two, so the goal
shows 120% and a full bar.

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
    },
    {
      "parentId": "release",
      "id": "defects",
      "areaId": "product",
      "outcome": "Reduce defects before release",
      "status": "active",
      "confidence": "high",
      "period": {
        "start": "2025-01-01",
        "end": "2025-01-31"
      },
      "metric": {
        "kind": "numeric",
        "start": 12,
        "target": 2,
        "unit": "defects",
        "linear": true
      },
      "measurements": [
        {
          "day": "2025-01-10",
          "value": 4
        },
        {
          "day": "2025-01-25",
          "value": 0
        }
      ]
    }
  ],
  "weeks": [
    {
      "start": "2025-01-20",
      "outcomes": [
        {
          "result": "Prepare release materials",
          "cards": [
            { "board": "Boards/Epics.md", "blockId": "mapcol" },
            { "board": "Boards/Marketing.md", "blockId": "mktready2" }
          ]
        }
      ]
    }
  ],
  "days": [],
  "reviews": []
}
```
