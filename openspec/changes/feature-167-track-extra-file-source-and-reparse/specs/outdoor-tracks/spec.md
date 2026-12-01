# Spec Delta

## ADDED Requirements

### Requirement: Extra files expose their parsed source and can be reparsed

The system SHALL show each track-owned secondary GPX file's parsed source — a device name or a recording app — in the Extra files list when that file's stored metadata contains it, and SHALL show no source for a file whose metadata predates the extraction. The owner of the track SHALL be able to reparse one extra file, which SHALL rebuild only that file's stored metadata, including its source, and SHALL NOT change the primary geometry, the primary distance, or the primary recording time. Every other viewer SHALL see the source line but no reparse control.

#### Scenario: An extra file shows its source

- **WHEN** a track's extra file metadata contains a device name or a recording app
- **THEN** its Extra files row shows that source with the matching `Device:` or `App:` prefix
- **AND** the map legend for that line uses the same source

#### Scenario: A legacy extra file shows no source

- **WHEN** an extra file was parsed before the source extraction and has no source metadata
- **THEN** its Extra files row shows no source
- **AND** its map legend keeps the existing `Original recording` title

#### Scenario: The owner reparses an extra file

- **WHEN** the track owner reparses one extra file
- **THEN** the system rebuilds that file's stored metadata
- **AND** the Extra files row and the map legend show the file's own source

#### Scenario: A failed reparse keeps the previous source

- **WHEN** the file cannot be fetched or parsed during a reparse
- **THEN** the stored metadata stays unchanged
- **AND** the row and the legend keep the previous source

#### Scenario: A reparse does not change the primary figures

- **WHEN** the owner reparses an extra file
- **THEN** the primary geometry, distance, and recording time stay unchanged
- **AND** only the reparsed file's row and line are affected

#### Scenario: Another viewer sees no reparse control

- **WHEN** a viewer who does not own the track opens the Extra files list
- **THEN** the source line is visible
- **AND** no reparse control is shown
