CREATE TABLE schools (
    slug  text PRIMARY KEY,
    title text NOT NULL
);

CREATE TABLE courses (
    slug           text PRIMARY KEY,
    title          text NOT NULL,
    school_slug    text NOT NULL REFERENCES schools (slug),
    format_version integer NOT NULL
);

CREATE TABLE seasons (
    course_slug text NOT NULL REFERENCES courses (slug) ON DELETE CASCADE,
    slug        text NOT NULL,
    title       text NOT NULL,
    position    integer NOT NULL,
    PRIMARY KEY (course_slug, slug)
);

CREATE TABLE episodes (
    course_slug text NOT NULL,
    season_slug text NOT NULL,
    slug        text NOT NULL,
    title       text NOT NULL,
    position    integer NOT NULL,
    PRIMARY KEY (course_slug, slug),
    FOREIGN KEY (course_slug, season_slug)
        REFERENCES seasons (course_slug, slug) ON DELETE CASCADE
);
