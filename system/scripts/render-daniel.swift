// From project root: node system/scripts/link-public-scores.js && swift system/scripts/render-daniel.swift
import PDFKit

struct Score: Decodable {
    let driveId: String
    let viewer: String?
    let pages: [String]?
}
let catalog = try Data(contentsOf: URL(fileURLWithPath: "system/data/inlineMusic.json"))
let scores = try JSONDecoder().decode([Score].self, from: catalog)
let output = URL(fileURLWithPath: "assets/inline-music", isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
for score in scores where score.viewer == nil {
    let source = URL(fileURLWithPath: "assets/local-scores/\(score.driveId).pdf").resolvingSymlinksInPath()
    guard source.path.contains("/Byzantine Music/EnglishByzantineMusic/Menaion/04 December/17 "),
          score.driveId.range(of: "^[a-zA-Z0-9_-]+$", options: .regularExpression) != nil,
          let pdf = PDFDocument(url: source), pdf.pageCount == score.pages?.count
    else { fatalError("Check public score and page count: \(score.driveId)") }
    for i in 0..<pdf.pageCount {
        guard let page = pdf.page(at: i),
              let data = page.thumbnail(of: NSSize(width: 1600, height: 2100), for: .mediaBox).tiffRepresentation,
              let png = NSBitmapImageRep(data: data)?.representation(using: .png, properties: [:])
        else { fatalError("Failed to render page \(i+1)") }
        try png.write(to: output.appendingPathComponent("\(score.driveId)-\(i+1).png"), options: .atomic)
    }
}
