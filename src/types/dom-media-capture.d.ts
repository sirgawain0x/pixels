/**
 * Media Capture from DOM Elements (captureStream).
 * Not yet in TypeScript's default DOM lib.
 * @see https://w3c.github.io/mediacapture-fromelement/
 */
interface HTMLMediaElement {
  captureStream(): MediaStream
}
