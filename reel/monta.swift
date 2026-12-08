// monta.swift — fotogrammi grezzi + WAV  →  un file .mp4
//
// Un attrezzo stupido di proposito: non sa nulla di nuvole. Legge dallo
// standard input una sequenza di fotogrammi BGRA (larghezza × altezza × 4
// byte, uno dietro l'altro), prende un WAV dal disco, e ne fa un H.264 + AAC
// con AVFoundation, che su questo computer c'è già. Serve a non dover
// installare ffmpeg per un video al mese.
//
//   swiftc -O monta.swift -o monta
//   node fotogrammi.js ... | ./monta --audio suono.wav --out nuvole.mp4 \
//                                    --w 1080 --h 1920 --fps 30 --frames 1800

import Foundation
import AVFoundation
import CoreVideo

func arg(_ nome: String, _ pre: String? = nil) -> String? {
    let a = CommandLine.arguments
    if let i = a.firstIndex(of: "--" + nome), i + 1 < a.count { return a[i + 1] }
    return pre
}
func num(_ nome: String, _ pre: Int) -> Int { Int(arg(nome) ?? "") ?? pre }

let W      = num("w", 1080)
let H      = num("h", 1920)
let FPS    = num("fps", 30)
let TOT    = num("frames", 1800)
let BITR   = num("bitrate", 16_000_000)
let AUDIO  = arg("audio", "suono.wav")!
let FUORI  = arg("out", "nuvole.mp4")!

let url = URL(fileURLWithPath: FUORI)
try? FileManager.default.removeItem(at: url)

let writer = try! AVAssetWriter(outputURL: url, fileType: .mp4)

let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: W,
    AVVideoHeightKey: H,
    AVVideoColorPropertiesKey: [
        AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
        AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
        AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
    ],
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: BITR,
        // una matrice di puntini è tutta dettaglio fine: con un bitrate avaro
        // l'H.264 la impasta, e le nuvole diventano una nebbia sporca
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: FPS * 2,
        AVVideoAllowFrameReorderingKey: true,
    ],
])
video.expectsMediaDataInRealTime = false

let adattatore = AVAssetWriterInputPixelBufferAdaptor(
    assetWriterInput: video,
    sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: W,
        kCVPixelBufferHeightKey as String: H,
    ])

let suono = AVAssetWriterInput(mediaType: .audio, outputSettings: [
    AVFormatIDKey: kAudioFormatMPEG4AAC,
    AVSampleRateKey: 44100,
    AVNumberOfChannelsKey: 2,
    AVEncoderBitRateKey: 192_000,
])
suono.expectsMediaDataInRealTime = false

// senza WAV si monta un video muto: serve a provare la messa in pagina
let conSuono = FileManager.default.fileExists(atPath: AUDIO)
writer.add(video)
if conSuono { writer.add(suono) }
writer.startWriting()
writer.startSession(atSourceTime: .zero)

/* --- i due flussi, chiesti dal montatore ------------------------------
   Non si può riempire prima tutto il video e poi tutto il suono: AVAssetWriter
   intreccia le due tracce mentre scrive, e se una resta troppo indietro smette
   di accettare l'altra — il programma si pianta senza dire niente (misurato:
   zero byte scritti, due processi fermi). Si lascia perciò che sia lui a
   chiedere i dati, ciascuna traccia sulla sua coda, e si aspetta che abbiano
   finito tutt'e due. */

let misura = W * H * 4
let input = FileHandle.standardInput
var buf = Data()

func leggiFotogramma() -> Data? {
    while buf.count < misura {
        guard let pezzo = try? input.read(upToCount: misura - buf.count),
              !pezzo.isEmpty else { return nil }
        buf.append(pezzo)
    }
    let f = Data(buf.prefix(misura))
    buf.removeFirst(misura)
    return f
}

var uscitaAudio: AVAssetReaderTrackOutput? = nil
var tracce: [AVAssetTrack] = []
var lettore: AVAssetReader? = nil
if conSuono {
    let bene = AVURLAsset(url: URL(fileURLWithPath: AUDIO))
    lettore = try! AVAssetReader(asset: bene)
    let sem = DispatchSemaphore(value: 0)
    bene.loadTracks(withMediaType: .audio) { t, _ in tracce = t ?? []; sem.signal() }
    sem.wait()
}

if let traccia = tracce.first {
    let u = AVAssetReaderTrackOutput(track: traccia, outputSettings: [
        AVFormatIDKey: kAudioFormatLinearPCM,
        AVLinearPCMBitDepthKey: 16,
        AVLinearPCMIsFloatKey: false,
        AVLinearPCMIsBigEndianKey: false,
        AVLinearPCMIsNonInterleaved: false,
        AVSampleRateKey: 44100,
        AVNumberOfChannelsKey: 2,
    ])
    lettore?.add(u)
    lettore?.startReading()
    uscitaAudio = u
}

let gruppo = DispatchGroup()
var i = 0
var finitoVideo = false
var finitoAudio = false

gruppo.enter()
video.requestMediaDataWhenReady(on: DispatchQueue(label: "nuvole.video")) {
    while video.isReadyForMoreMediaData {
        if finitoVideo { return }
        if i >= TOT {
            finitoVideo = true; video.markAsFinished(); gruppo.leave(); return
        }
        guard let dati = leggiFotogramma() else {
            finitoVideo = true; video.markAsFinished(); gruppo.leave(); return
        }
        var pb: CVPixelBuffer?
        guard let pool = adattatore.pixelBufferPool,
              CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb) == kCVReturnSuccess,
              let pixel = pb else {
            finitoVideo = true; video.markAsFinished(); gruppo.leave(); return
        }
        CVPixelBufferLockBaseAddress(pixel, [])
        let riga = CVPixelBufferGetBytesPerRow(pixel)
        if let base = CVPixelBufferGetBaseAddress(pixel) {
            dati.withUnsafeBytes { (src: UnsafeRawBufferPointer) in
                // la riga del CVPixelBuffer può essere più larga di W*4: si copia
                // riga per riga, altrimenti l'immagine esce inclinata
                for y in 0..<H {
                    memcpy(base.advanced(by: y * riga),
                           src.baseAddress!.advanced(by: y * W * 4), W * 4)
                }
            }
        }
        CVPixelBufferUnlockBaseAddress(pixel, [])
        adattatore.append(pixel, withPresentationTime:
            CMTime(value: CMTimeValue(i), timescale: CMTimeScale(FPS)))
        i += 1
        if i % 150 == 0 {
            FileHandle.standardError.write("montati \(i) / \(TOT)\n".data(using: .utf8)!)
        }
    }
}

if conSuono {
gruppo.enter()
suono.requestMediaDataWhenReady(on: DispatchQueue(label: "nuvole.suono")) {
    while suono.isReadyForMoreMediaData {
        if finitoAudio { return }
        guard let campione = uscitaAudio?.copyNextSampleBuffer() else {
            finitoAudio = true; suono.markAsFinished(); gruppo.leave(); return
        }
        suono.append(campione)
    }
}
}

gruppo.wait()

let fine = DispatchSemaphore(value: 0)
writer.finishWriting { fine.signal() }
fine.wait()

if writer.status != .completed {
    FileHandle.standardError.write("montaggio fallito: \(writer.error?.localizedDescription ?? "?")\n".data(using: .utf8)!)
    exit(1)
}
print("\(FUORI) — \(i) fotogrammi")
