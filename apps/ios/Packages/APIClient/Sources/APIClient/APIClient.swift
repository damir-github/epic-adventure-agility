import Foundation
import OpenAPIRuntime
import OpenAPIURLSession

/// A client for the API at `baseURL` (the server root; paths in the contract start with `/v1`).
public func makeAPIClient(baseURL: URL) -> Client {
    Client(serverURL: baseURL, transport: URLSessionTransport())
}

/// Short reason for a failed call, without the generator's request dump.
func describe(_ error: any Error) -> String {
    let underlying = (error as? ClientError)?.underlyingError ?? error
    return underlying.localizedDescription
}
