# Recorded App Clips (`public/clips/`)

Drop your recorded Android clips and poster images here. The **Inside Selene** showcase automatically plays any available clip muted & looped inside its phone bezel, and falls back to the built-in styled preview until you add the file.

| Slot ID | Expected Video Files | Optional Poster |
| :--- | :--- | :--- |
| `reader` | `reader.webm`, `reader.mp4` | `reader.jpg` |
| `discover` | `discover.webm`, `discover.mp4` | `discover.jpg` |
| `series` | `series.webm`, `series.mp4` | `series.jpg` |
| `library` | `library.webm`, `library.mp4` | `library.jpg` |

Once recorded, flip `hasClip: true` for that slot in `src/config/content.ts`.
