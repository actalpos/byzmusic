// Run from project root with the public December 17 folder as argument.
import PDFKit
guard CommandLine.arguments.count == 2 else { fatalError("Supply the public December 17 folder") }
let directory = URL(fileURLWithPath: CommandLine.arguments[1]).resolvingSymlinksInPath()
guard directory.path.contains("/Byzantine Music/EnglishByzantineMusic/Menaion/04 December/17 ") else {
    fatalError("Expected the public December 17 folder")
}
let files = try FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
let output = URL(fileURLWithPath: "assets/score-excerpts", isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
for (prefix, count, offset) in [("01 LihcSticherasA-4th-JEM-",12,0), ("06 Aposticha-4th-JEM-",6,12)] {
    let matches = files.filter { $0.lastPathComponent.hasPrefix(prefix) && $0.pathExtension == "pdf" }
    guard matches.count == 1, let pdf = PDFDocument(url: matches[0]), pdf.pageCount == count,
          pdf.page(at:0)?.string?.contains("Prophet Daniel") == true else { fatalError("Check score: " + prefix) }
    for i in 0..<count {
        let image = pdf.page(at:i)!.thumbnail(of: NSSize(width:1600,height:2100), for:.mediaBox)
        let png = NSBitmapImageRep(data:image.tiffRepresentation!)!.representation(using:.png, properties:[:])!
        try png.write(to:output.appendingPathComponent("daniel-\(offset+i+1).png"), options:.atomic)
    }
}
