//! The catalogue tables: schools, courses, seasons, episodes. Same schema
//! the earlier sqlx migration made; `if_not_exists` lets a database that
//! sqlx already set up adopt this migration without error.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

#[derive(DeriveIden)]
enum Schools {
    Table,
    Slug,
    Title,
}

#[derive(DeriveIden)]
enum Courses {
    Table,
    Slug,
    Title,
    SchoolSlug,
    FormatVersion,
}

#[derive(DeriveIden)]
enum Seasons {
    Table,
    CourseSlug,
    Slug,
    Title,
    Position,
}

#[derive(DeriveIden)]
enum Episodes {
    Table,
    CourseSlug,
    SeasonSlug,
    Slug,
    Title,
    Position,
}

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Schools::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(Schools::Slug)
                            .text()
                            .not_null()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(Schools::Title).text().not_null())
                    .to_owned(),
            )
            .await?;
        manager
            .create_table(
                Table::create()
                    .table(Courses::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(Courses::Slug)
                            .text()
                            .not_null()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(Courses::Title).text().not_null())
                    .col(ColumnDef::new(Courses::SchoolSlug).text().not_null())
                    .col(ColumnDef::new(Courses::FormatVersion).integer().not_null())
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_courses_school")
                            .from(Courses::Table, Courses::SchoolSlug)
                            .to(Schools::Table, Schools::Slug),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .create_table(
                Table::create()
                    .table(Seasons::Table)
                    .if_not_exists()
                    .col(ColumnDef::new(Seasons::CourseSlug).text().not_null())
                    .col(ColumnDef::new(Seasons::Slug).text().not_null())
                    .col(ColumnDef::new(Seasons::Title).text().not_null())
                    .col(ColumnDef::new(Seasons::Position).integer().not_null())
                    .primary_key(Index::create().col(Seasons::CourseSlug).col(Seasons::Slug))
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_seasons_course")
                            .from(Seasons::Table, Seasons::CourseSlug)
                            .to(Courses::Table, Courses::Slug)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .create_table(
                Table::create()
                    .table(Episodes::Table)
                    .if_not_exists()
                    .col(ColumnDef::new(Episodes::CourseSlug).text().not_null())
                    .col(ColumnDef::new(Episodes::SeasonSlug).text().not_null())
                    .col(ColumnDef::new(Episodes::Slug).text().not_null())
                    .col(ColumnDef::new(Episodes::Title).text().not_null())
                    .col(ColumnDef::new(Episodes::Position).integer().not_null())
                    .primary_key(
                        Index::create()
                            .col(Episodes::CourseSlug)
                            .col(Episodes::Slug),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_episodes_season")
                            .from(
                                Episodes::Table,
                                (Episodes::CourseSlug, Episodes::SeasonSlug),
                            )
                            .to(Seasons::Table, (Seasons::CourseSlug, Seasons::Slug))
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for table in [
            Episodes::Table.into_table_ref(),
            Seasons::Table.into_table_ref(),
            Courses::Table.into_table_ref(),
            Schools::Table.into_table_ref(),
        ] {
            manager
                .drop_table(Table::drop().table(table).to_owned())
                .await?;
        }
        Ok(())
    }
}
