---
name: GlobalEdge Research
description: Institutional research workstation for GlobalEdge Brokerage; source-backed briefs from historical news, SEC filings and price records.
colors:
  canvas: "#f7f8fa"
  surface: "#ffffff"
  surface-well: "#f2f4f7"
  ink: "#1f2933"
  ink-secondary: "#4f5b67"
  ink-meta: "#65717d"
  navy: "#142b45"
  navy-raised: "#1c3756"
  navy-ink: "#c9d4df"
  accent-steel: "#365a78"
  accent-wash: "#e8eef4"
  line: "#d9e0e6"
  line-strong: "#c4ced8"
  positive: "#247a60"
  positive-wash: "#e6f2ed"
  negative: "#b64b4b"
  negative-wash: "#f8eaea"
  sample-ochre: "#7a5a12"
  sample-wash: "#f7f0de"
  sample-line: "#e3d3a8"
typography:
  headline:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 650
    lineHeight: 1.4
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"cv11\", \"ss01\""
  body-reading:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
  meta:
    fontFamily: "IBM Plex Mono, ui-monospace, Courier New, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.01em"
rounded:
  tag: "3px"
  base: "4px"
spacing:
  row-compact: "7px"
  row: "12px"
  gap-compact: "12px"
  pad-compact: "14px"
  gap: "16px"
  pad: "20px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.base}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.accent-steel}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.navy}"
    rounded: "{rounded.base}"
    padding: "0 14px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.accent-wash}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "7px 10px"
    height: "36px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.base}"
    padding: "{spacing.pad}"
  tag-sample:
    backgroundColor: "{colors.sample-wash}"
    textColor: "{colors.sample-ochre}"
    rounded: "{rounded.tag}"
    padding: "0 7px"
    height: "22px"
  ticker:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.navy}"
    typography: "{typography.meta}"
    rounded: "{rounded.tag}"
    padding: "2px 6px"
  sidebar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.navy-ink}"
    width: "248px"
---

# Design System: GlobalEdge Research

## Overview

A flat, institutional workstation. The interface earns trust through structure: a navy rail, white panels on a cool grey canvas, hairline borders, aligned tables and monospaced identifiers. There's no decorative imagery, no gradients, no eyebrow labels above headings, and no marketing hero. Light mode only.

The one expressive move is the honesty system. Anything illustrative (sample responses, demonstration access) carries a muted ochre marker, so a reader can always tell real evidence from sample content. Status colours are reserved for status.

Mode is Operate: scanability, consistency and keyboard reach outrank expression.

## Colors

- **Navy** is the structural colour: sidebar, primary buttons, page and panel headings, the selected segmented control.
- **Accent steel** handles interaction: links, focus rings (2px outline, 2px offset), hover on primary buttons, selected template rows and citation chips via **accent wash**.
- **Canvas / surface / surface-well** layer the page: canvas behind, white panels, wells for preserved questions, table group rows and disabled fields.
- **Ink, ink-secondary, ink-meta** form the text ramp; meta never goes below 12px.
- **Line / line-strong** are 1px borders; line-strong is for inputs and outlined buttons.
- **Positive and negative** appear only on status tags, failure/ready left rules, validation and blocked notices, always paired with text.
- **Sample ochre** (with wash and line) marks illustrative content and demonstration access only.

## Typography

Inter variable (self-hosted, 100-900) for the interface; IBM Plex Mono 400/500 for references, timestamps, tickers, counts and source IDs. Headline 30px (26px under 768px), panel titles 16px, card titles 15px, body 14px, reading text in briefs 15px/1.7 with a 76ch measure, tables 13.5px, labels 13px, metadata 12px minimum. Numeric cells use `tabular-nums`. Weights stay between 400 and 650; nothing thin.

## Layout

- 248px fixed navy sidebar plus a sticky 56px white top bar; content max width 1320px with 28px/32px page padding.
- Dashboard uses a 12-column grid with 8/4 spans; the workspace is 1.55fr/1fr; briefs use a main column plus a 320px sticky details rail; governance uses main plus 340px.
- Density toggles `--pad` 20 to 14, `--row` 12 to 7, `--gap` 16 to 12 via `data-density="compact"` on `.app`.
- Breakpoints: 1180px collapses side rails and 8/4 spans; 900px hides the sidebar behind a drawer and stacks the sign-in panels; 767px goes single column.
- Print renders the Research Brief page only, with all shell chrome hidden.

## Elevation & Depth

Flat. Depth comes from tonal layering (canvas, surface, well) and 1px borders. The only shadows are focus halos (`0 0 0 3px rgba(54,90,120,0.15-0.18)`) on inputs and selected source cards, plus inset 3px left rules marking selection.

## Shapes

4px radius on buttons, inputs, panels and cards; 3px on tags, tickers and citation chips; circles only for avatars and status dots. Selection and state use a 3px left rule (source cards, failure/ready panels, selected roles and templates) rather than fills.

## Components

- **Buttons:** primary (navy), secondary (outlined, line-strong), ghost; 36px tall, 30px small, 13px/600. Disabled states use well background and meta ink, not opacity.
- **Panels:** white, 1px line, 48px header row with a 16px title, optional footer on `#fafbfc`.
- **Data tables:** 12px semibold header on `#fafbfc`, 13.5px cells, right-aligned numerics, hover row tint, group rows on the well.
- **Source cards:** kind label in accent steel, mono reference line, field grid with italic "Unavailable" for missing metadata, quoted excerpt on the well. A focused or cited card gets an accent border and halo.
- **Citation chips:** mono 12px on accent wash; invert to navy on hover.
- **Tags:** neutral, navy, sample, positive, negative.
- **Notices:** 3px left rule; sample notices in ochre.
- **Empty states:** a 36px bordered icon tile, title and one sentence, with an optional action.
- **Motion:** 150-200ms colour transitions only; skeleton shimmer and the nav in-progress pulse switch off under reduced motion.

## Do's and Don'ts

- Do label missing metadata as unavailable instead of hiding the field.
- Do mark every illustrative record and demonstration surface in sample ochre.
- Do keep identifiers, times and counts in Plex Mono with tabular figures.
- Don't add eyebrow kickers above headings, gradients, glows or drop shadows.
- Don't show fabricated prices, index levels, coverage counts or quality scores.
- Don't use positive or negative colour for decoration or as the only status signal.
- Don't round beyond 4px or use pill-shaped controls.
