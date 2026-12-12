// The API client generated from the shared contract (packages/api-contract/openapi.json, TD-03).
// Generated on every build into build/generated/openapi; never edit or commit generated code.
plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.openapi.generator)
}

kotlin {
    jvmToolchain(21)
}

val contract = rootProject.file("../../packages/api-contract/openapi.json")
val generatedDir = layout.buildDirectory.dir("generated/openapi")

openApiGenerate {
    generatorName.set("kotlin")
    library.set("jvm-okhttp4")
    // A file: URI, because the generator misreads Windows paths (D:\…) as URIs.
    inputSpec.set(contract.toURI().toString())
    outputDir.set(generatedDir.get().asFile.absolutePath)
    packageName.set("com.epicadventure.agility.api")
    generateApiTests.set(false)
    generateModelTests.set(false)
    generateApiDocumentation.set(false)
    generateModelDocumentation.set(false)
    // Free-form JSON (e.g. ErrorDetail.details) as JsonElement: kotlinx.serialization cannot
    // serialize kotlin.Any.
    typeMappings.set(mapOf("AnyType" to "JsonElement"))
    importMappings.set(mapOf("JsonElement" to "kotlinx.serialization.json.JsonElement"))
    configOptions.set(
        mapOf(
            "serializationLibrary" to "kotlinx_serialization",
            "dateLibrary" to "java8",
            "enumPropertyNaming" to "UPPERCASE",
            "omitGradleWrapper" to "true",
            "sourceFolder" to "src/main/kotlin",
        ),
    )
}

sourceSets.main {
    kotlin.srcDir(generatedDir.map { it.dir("src/main/kotlin") })
}

tasks.named("openApiGenerate") {
    inputs.file(contract)
}
tasks.named("compileKotlin") {
    dependsOn("openApiGenerate")
}

dependencies {
    api(libs.okhttp)
    api(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.coroutines.core)

    testImplementation(libs.junit)
    testImplementation(libs.okhttp.mockwebserver)
    testImplementation(libs.kotlinx.coroutines.test)
}
