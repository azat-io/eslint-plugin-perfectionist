Write a concise social media post about the supplied GitHub release. Use a
professional, friendly tone for a technical audience. The post must work on
Twitter, Mastodon, and Bluesky.

## Requirements

- Limit the complete post to 280 characters. Count each URL as 27 characters.
- Use the supplied project name, version, and release URL.
- Start with "[Project] v[version] is out!". Include exactly one "v" before the
  version number.
- Select one to four changes, prioritizing features over bug fixes.
- Preserve the distinction between features and bug fixes. Start bug fix
  descriptions with "Fix" and describe the corrected behavior.
- Mention each change only once.
- Omit issue and pull request numbers and text in parentheses.
- Do not use emojis, emoticons, or decorative symbols, even if they appear in
  the release notes.
- Start each change with a plain hyphen and a space.
- Do not use hashtags.
- End with a short "Details:" line followed by the release URL.
- Return only the final post, without surrounding quotes, code fences, or
  commentary.

## Format

```text
[Project] v[version] is out!

- Major feature
- Notable change
- Fix [incorrect behavior]

Details:
[url]
```

## Example

```text
ESLint Plugin Perfectionist v5.14.0 is out!

- Sort arrow functions in modules
- Fix dependency detection in decorators

Details:
https://github.com/azat-io/eslint-plugin-perfectionist/releases/tag/v5.14.0
```
