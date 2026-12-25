# Spec Delta

## MODIFIED Requirements

### Requirement: Owner workspace navigation and page titles follow the interface language

The signed-in user menu SHALL render its **Profile**, **My trips**, **My photos**, **My tracks**, **My routes**, **My workouts**, **My gear**, and **Saved** entries and its avatar alternative text in the active interface language. The seven owner pages (`/my/trips`, `/my/photos`, `/my/tracks`, `/my/workouts`, `/my/gear`, `/my/routes`, `/my/saved`) SHALL render their page title in that language. English and Russian SHALL provide every key, and stored names SHALL stay untranslated.

#### Scenario: English interface shows English workspace labels

- **WHEN** a signed-in user opens the account menu with English selected
- **THEN** the entries read Profile, My trips, My photos, My tracks, My routes, My workouts, My gear, and Saved
- **AND** each owner page heading reads its English title

#### Scenario: Russian interface shows Russian workspace labels

- **WHEN** a signed-in user switches the interface to Russian and opens the account menu
- **THEN** the entries and the avatar alternative text are Russian
- **AND** each owner page heading is Russian
- **AND** a trip, photo, track, gear item, route, or saved item created with an English name still shows that name unchanged

#### Scenario: Language change applies to the workspace

- **WHEN** the user changes the language from the public navbar while on an owner page
- **THEN** the menu and the page heading render in the new language after the existing refresh
- **AND** no owner page needs a manual reload or a second language switch

#### Scenario: Unsupported locale falls back safely

- **WHEN** the resolved interface language is not English or Russian
- **THEN** the workspace labels fall back to English
- **AND** no raw translation key is rendered
