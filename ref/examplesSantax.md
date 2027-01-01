# Dynamic Template Examples & Expected Outputs

This document shows three example templates—**Simple**, **Basic**, and **Complex**—using the dynamic template syntax, along with the input `resource` data and expected rendered output for each.

---

## Case 1: Simple Template — User Greeting Card

A minimal template using path interpolation (`{{user:info}}`) and `{{#fallback}}` for a missing value.

### Template

```text
Hello, {{#fallback (user:name)}}Guest{{#end}}!
Role: {{user:info}}

```

### Input Resource (`data`)

```json
{
  "user": {
    "info": "Standard Member"
  }
}

```

### Expected Output

```text
Hello, Guest!
Role: Standard Member

```

---

## Case 2: Basic Template — Order Summary

Demonstrates `{{#if}}` / `{{#else}}`, `{{#forEach}}` with a loop variable, and `{{#switch}}` / `{{#case}}` / `{{#default}}`.

### Template2

```text
{{#if (order:paid)}}
Status: Paid
{{#else}}
Status: Pending Payment
{{#end}}

Items:
{{#forEach (order:items) as (item)}}
- {{item:name}} ({{item:qty}}) [{{#switch (item:tier) case (pro)}}Pro{{#case (team)}}Team{{#default}}Basic{{#end}}]
{{#end}}

```

### Input Resource (`data`)2

```json
{
  "order": {
    "paid": true,
    "items": [
      { "name": "Cloud Storage", "qty": 2, "tier": "pro" },
      { "name": "Seat License", "qty": 5, "tier": "standard" }
    ]
  }
}

```

### Expected Output2

```text
Status: Paid

Items:
- Cloud Storage (2) [Pro]
- Seat License (5) [Basic]

```

---

## Case 3: Complex Template — Dashboard & Activity Feed

Combines nested `{{#if}}` / `{{#elseIf}}` / `{{#else}}`, `{{#forEach}}`, `{{#switch}}`, and `{{#fallback}}` inside a multi-section document.

### Template3

```text
# {{#fallback (raysite:portal:title)}}Workspace{{#end}}

{{#if (account:suspended)}}
Alert: Your account is suspended. Contact {{#fallback (support:email)}}help@example.com{{#end}}.
{{#elseIf (account:trialDaysLeft)}}
Trial active: {{account:trialDaysLeft}} days remaining.
{{#else}}
Plan: {{account:plan}}
{{#end}}

## Activity Feed
{{#forEach (feed:entries) as (entry)}}
* [{{#switch (entry:kind) case (1)}}Deploy{{#case (2)}}Alert{{#default}}Note{{#end}}] {{entry:title}} — {{#fallback (entry:actor)}}System{{#end}}
{{#end}}

```

### Input Resource (`data`)3

```json
{
  "portal": {
    "title": "RaySite Console"
  },
  "account": {
    "suspended": false,
    "trialDaysLeft": 7,
    "plan": "Enterprise"
  },
  "feed": {
    "entries": [
      { "kind": "1", "title": "v2.4 released", "actor": "Maya" },
      { "kind": 2, "title": "High CPU spike", "actor": "" },
      { "kind": "9", "title": "Weekly sync notes" }
    ]
  }
}

```

### Expected Output3

```text
# RaySite Console

Trial active: 7 days remaining.

## Activity Feed
* [Deploy] v2.4 released — Maya
* [Alert] High CPU spike — System
* [Note] Weekly sync notes — System

```
