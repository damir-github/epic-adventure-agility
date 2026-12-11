import Foundation
import Testing
@testable import EpicAdventureAgility

struct AppDatabaseTests {
    @Test func migratesAndStartsEmpty() throws {
        let database = try AppDatabase.inMemory()
        #expect(try database.cachedContent() == nil)
    }

    @Test func contentCacheKeepsOneRow() throws {
        let database = try AppDatabase.inMemory()
        let first = CachedContent(json: #"{"courses":[]}"#, fetchedAt: Date(timeIntervalSince1970: 1_800_000_000))
        let second = CachedContent(json: #"{"courses":[1]}"#, fetchedAt: Date(timeIntervalSince1970: 1_800_000_060))
        try database.saveContent(first)
        try database.saveContent(second)
        #expect(try database.cachedContent() == second)
    }
}
