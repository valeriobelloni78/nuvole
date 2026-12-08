// ------------------------------------------------------------------
// Guardare dentro un video già montato.
//
// Non è un passaggio della lavorazione: è il controllo. I fotogrammi che
// escono da `mostra.js` si guardano con `guarda.js`, ma quelli sono i
// fotogrammi PRIMA del codificatore — e il difetto che conta, in un video di
// puntini da due pixel, nasce proprio lì. Questo li ritira fuori dal file
// finito, cioè esattamente come li vedrà chi guarda.
//
//   swiftc -O sbircia.swift -o sbircia
//   ./sbircia mostra-21.mp4 0.5 13 26 39      → mostra-21-00.5.png, ...
// ------------------------------------------------------------------
import AVFoundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let argomenti = CommandLine.arguments
guard argomenti.count >= 2 else {
    FileHandle.standardError.write("uso: sbircia <video> [secondi...]\n".data(using: .utf8)!)
    exit(1)
}
let percorso = argomenti[1]
let istanti = argomenti.dropFirst(2).compactMap { Double($0) }

let asset = AVURLAsset(url: URL(fileURLWithPath: percorso))
let semaforo = DispatchSemaphore(value: 0)

Task {
    do {
        let durata = try await asset.load(.duration)
        let piste = try await asset.load(.tracks)
        print(String(format: "%@ · %.2f s", (percorso as NSString).lastPathComponent,
                     CMTimeGetSeconds(durata)))
        for p in piste {
            let tipo = p.mediaType
            let misura = try await p.load(.naturalSize)
            let fps = try await p.load(.nominalFrameRate)
            let bit = try await p.load(.estimatedDataRate)
            print(String(format: "  %@  %.0fx%.0f  %.2f fps  %.1f Mbit/s",
                         tipo.rawValue, misura.width, misura.height, fps, bit / 1e6))
        }

        if !istanti.isEmpty {
            let gen = AVAssetImageGenerator(asset: asset)
            gen.appliesPreferredTrackTransform = true
            // esatto: senza questo si prende il fotogramma chiave più vicino
            gen.requestedTimeToleranceBefore = .zero
            gen.requestedTimeToleranceAfter = .zero
            let base = (percorso as NSString).deletingPathExtension
            for t in istanti {
                let (img, vero) = try await gen.image(at: CMTime(seconds: t, preferredTimescale: 600))
                let nome = String(format: "%@-%05.1f.png", base, t)
                guard let dest = CGImageDestinationCreateWithURL(
                        URL(fileURLWithPath: nome) as CFURL, UTType.png.identifier as CFString, 1, nil)
                else { throw NSError(domain: "png", code: 1) }
                CGImageDestinationAddImage(dest, img, nil)
                CGImageDestinationFinalize(dest)
                print(String(format: "  %@  (chiesto %.2f s, avuto %.3f s)", nome, t,
                             CMTimeGetSeconds(vero)))
            }
        }
    } catch {
        FileHandle.standardError.write("errore: \(error)\n".data(using: .utf8)!)
        exit(1)
    }
    semaforo.signal()
}
semaforo.wait()
