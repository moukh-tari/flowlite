# FlowLite design notes

## Who it is for

People who want to sketch a small piece of decision logic (route an order, triage a ticket,
raise an alert) and watch it run, without writing code. The editor has to make one thing
obvious: which way the data went, and why.

## Visual direction: a signal box

Automation builders usually look like a dark canvas with neon nodes, or a white dot grid with
pastel cards. FlowLite borrows from railway signalling diagrams instead. Edges are drawn as
track with rounded points, conditions are switches with two exits, and a run lights the route
the data actually took, step by step. That run trace is the one memorable element; the rest of
the chrome stays quiet so it can carry the screen.

### Palette

| Token | Hex | Use |
| --- | --- | --- |
| `ink` | `#18242F` | Text, primary buttons, track |
| `slate` | `#5B6B78` | Secondary text, idle edges |
| `board` | `#E6ECEE` | Canvas background (signal-board grey-blue) |
| `panel` | `#F8FAFA` | Sidebars and panels |
| `go` | `#1E7F55` | Start node, successful steps |
| `caution` | `#B7791F` | Condition node, warnings |
| `route` | `#2F5FA7` | Log node, selection, focus ring |
| `halt` | `#B4303A` | End node, failures, errors |

Node colours encode node type, and run colours encode status. Status always comes with an icon
and text as well as colour, so it reads without colour vision.

### Type

- **Schibsted Grotesk** for the interface. It is a news grotesk with sturdy, slightly condensed
  shapes that keep labels legible at small sizes on a busy canvas.
- **JetBrains Mono** only where users type machine-readable text: field paths like
  `order.total`, JSON input and log output.

Scale: 12 / 13 / 14 / 16 / 20 px, weights 450 / 600 / 700. Sentence case everywhere.

### Shape language

Shape encodes node role, so radii differ on purpose:

- Start: full pill (where the line begins).
- End: pill with a double rule (a buffer stop).
- Condition: square-cornered card with two labelled exits, Yes on top and No below.
- Log message: 8 px card.

## Layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│ FlowLite  │ Workflow name (editable)   saved state │ Issues  Export  Save  Run │
├────────────┬─────────────────────────────────────────────┬───────────────┤
│ Workflows  │                                             │ Step settings │
│  list      │                 canvas                       │  or workflow  │
│            │                                             │  settings     │
│ Add a step │                                             │               │
│  Start…    │                                             │               │
├────────────┴─────────────────────────────────────────────┴───────────────┤
│ Run panel: status · steps timeline · logs        (collapsible)            │
└──────────────────────────────────────────────────────────────────────────┘
```

Below 1024 px the two sidebars become drawers opened from the toolbar, and the run panel
becomes a bottom sheet. Content is left aligned throughout.

## Interaction principles

1. Every step can be added by dragging from the palette or by clicking it (keyboard friendly).
2. Validation runs as you edit; problems are listed in the Issues popover and marked on the
   node they belong to. Clicking an issue selects that node.
3. Running saves first, then animates the route: visited steps get a numbered badge in the
   order they ran, the edges they took light up, unvisited steps fade.
4. Motion is limited to that trace and to panels opening. `prefers-reduced-motion` turns the
   trace into an instant state change.
