//! Format version 1: the order of schools and of the courses in each, a
//! school's optional tile place, and the course prerequisite table.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

#[derive(DeriveIden)]
enum Schools {
    Table,
    Position,
    PlaceColumn,
    PlaceRow,
    PlaceColumns,
    PlaceRows,
}

#[derive(DeriveIden)]
enum Courses {
    Table,
    Slug,
    Position,
}

#[derive(DeriveIden)]
enum CoursePrerequisites {
    Table,
    CourseSlug,
    PrerequisiteSlug,
}

const PLACE: [Schools; 4] = [
    Schools::PlaceColumn,
    Schools::PlaceRow,
    Schools::PlaceColumns,
    Schools::PlaceRows,
];

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        // Existing rows get position 0; the loader rewrites the whole
        // catalogue at startup, so the default is only a placeholder.
        manager
            .alter_table(
                Table::alter()
                    .table(Schools::Table)
                    .add_column(
                        ColumnDef::new(Schools::Position)
                            .integer()
                            .not_null()
                            .default(0),
                    )
                    .to_owned(),
            )
            .await?;
        for col in PLACE {
            manager
                .alter_table(
                    Table::alter()
                        .table(Schools::Table)
                        .add_column(ColumnDef::new(col).integer().null())
                        .to_owned(),
                )
                .await?;
        }
        manager
            .alter_table(
                Table::alter()
                    .table(Courses::Table)
                    .add_column(
                        ColumnDef::new(Courses::Position)
                            .integer()
                            .not_null()
                            .default(0),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .create_table(
                Table::create()
                    .table(CoursePrerequisites::Table)
                    .col(
                        ColumnDef::new(CoursePrerequisites::CourseSlug)
                            .text()
                            .not_null(),
                    )
                    .col(
                        ColumnDef::new(CoursePrerequisites::PrerequisiteSlug)
                            .text()
                            .not_null(),
                    )
                    .primary_key(
                        Index::create()
                            .col(CoursePrerequisites::CourseSlug)
                            .col(CoursePrerequisites::PrerequisiteSlug),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_course_prerequisites_course")
                            .from(CoursePrerequisites::Table, CoursePrerequisites::CourseSlug)
                            .to(Courses::Table, Courses::Slug)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_course_prerequisites_prerequisite")
                            .from(
                                CoursePrerequisites::Table,
                                CoursePrerequisites::PrerequisiteSlug,
                            )
                            .to(Courses::Table, Courses::Slug)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(CoursePrerequisites::Table).to_owned())
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Courses::Table)
                    .drop_column(Courses::Position)
                    .to_owned(),
            )
            .await?;
        for col in PLACE {
            manager
                .alter_table(
                    Table::alter()
                        .table(Schools::Table)
                        .drop_column(col)
                        .to_owned(),
                )
                .await?;
        }
        manager
            .alter_table(
                Table::alter()
                    .table(Schools::Table)
                    .drop_column(Schools::Position)
                    .to_owned(),
            )
            .await
    }
}
