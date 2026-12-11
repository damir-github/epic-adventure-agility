import Foundation
import GRDB

/// The app's local database (GRDB, TS §9.1). Add a migration for every schema change; never edit
/// a registered one.
final class AppDatabase: Sendable {
    private let writer: any DatabaseWriter

    init(_ writer: any DatabaseWriter) throws {
        self.writer = writer
        try Self.migrator.migrate(writer)
    }

    /// The on-disk database in Application Support.
    static func openShared() throws -> AppDatabase {
        let folder = try FileManager.default.url(
            for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true
        )
        return try AppDatabase(DatabasePool(path: folder.appendingPathComponent("eaa.sqlite").path))
    }

    /// An empty in-memory database, for tests and previews.
    static func inMemory() throws -> AppDatabase {
        try AppDatabase(DatabaseQueue())
    }

    private static var migrator: DatabaseMigrator {
        var migrator = DatabaseMigrator()
        migrator.registerMigration("v1-content-cache") { db in
            try db.create(table: ContentCacheRecord.databaseTableName) { t in
                t.primaryKey("id", .integer)
                t.column("json", .text).notNull()
                t.column("fetchedAt", .datetime).notNull()
            }
        }
        return migrator
    }
}

// MARK: - Content cache

/// The last content payload (`GET /content`, M4-02) as received, so screens open instantly and
/// offline (TS §9.1). One row; filled in M5.
struct CachedContent: Equatable, Sendable {
    let json: String
    let fetchedAt: Date
}

private struct ContentCacheRecord: Codable, FetchableRecord, PersistableRecord {
    static let databaseTableName = "content_cache"
    static let singleRow: Int64 = 1

    var id: Int64 = singleRow
    var json: String
    var fetchedAt: Date
}

extension AppDatabase {
    func saveContent(_ content: CachedContent) throws {
        try writer.write { db in
            try ContentCacheRecord(json: content.json, fetchedAt: content.fetchedAt).save(db)
        }
    }

    func cachedContent() throws -> CachedContent? {
        try writer.read { db in
            try ContentCacheRecord.fetchOne(db, key: ContentCacheRecord.singleRow)
                .map { CachedContent(json: $0.json, fetchedAt: $0.fetchedAt) }
        }
    }
}
