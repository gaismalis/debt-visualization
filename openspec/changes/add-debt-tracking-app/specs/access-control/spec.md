# Spec Delta

## Purpose

Keeps the single owner's financial data private by requiring a password before any page or data can be seen or changed.

## ADDED Requirements

### Requirement: Password sign-in
The system SHALL allow access only after the owner enters the configured password, and SHALL then keep them signed in for 30 days on that browser.

#### Scenario: Correct password
- **WHEN** the owner enters the correct password on the sign-in page
- **THEN** they are signed in and taken to the Progress page

#### Scenario: Wrong password
- **WHEN** a wrong password is entered
- **THEN** access is denied with an "incorrect password" message

### Requirement: Sign-in rate limiting
The system SHALL reject sign-in attempts for 15 minutes after 10 failed attempts within 15 minutes.

#### Scenario: Too many failed attempts
- **GIVEN** 10 failed attempts in the last 15 minutes
- **WHEN** another attempt is made, even with the correct password
- **THEN** it is rejected with a "try again later" message

### Requirement: All pages and data protected
The system SHALL require a valid session for every page and every data read or write except the sign-in page.

#### Scenario: Unauthenticated page request
- **WHEN** a visitor without a session opens any app page
- **THEN** they are redirected to the sign-in page

#### Scenario: Unauthenticated data request
- **WHEN** a data request arrives without a valid session
- **THEN** the system responds with HTTP 401 and returns no data

### Requirement: Sign out
The system SHALL allow the owner to sign out, ending the session on that browser.

#### Scenario: Owner signs out
- **WHEN** the owner chooses "Sign out"
- **THEN** the session is invalidated and the next page request redirects to sign-in

### Requirement: Password not stored in plain text
The system SHALL keep the password only as a salted slow hash in its configuration, never in plain text.

#### Scenario: Configuration inspected
- **WHEN** the app's configuration is inspected
- **THEN** it contains a password hash and no plain-text password
