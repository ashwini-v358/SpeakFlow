const TARGET_SAMPLE_RATE = 16000

export function float32ToPcm16(samples, sourceSampleRate) {
  if (!Number.isFinite(sourceSampleRate) || sourceSampleRate <= 0) {
    throw new Error('Audio sample rate must be a positive number.')
  }

  const ratio = sourceSampleRate / TARGET_SAMPLE_RATE
  const outputLength = Math.floor(samples.length / ratio)
  const output = new Int16Array(outputLength)

  for (let outputIndex = 0; outputIndex < outputLength; outputIndex += 1) {
    const sourceStart = outputIndex * ratio
    const sourceEnd = (outputIndex + 1) * ratio
    let weightedSample = 0
    let totalWeight = 0

    for (let sourceIndex = Math.floor(sourceStart); sourceIndex < Math.ceil(sourceEnd); sourceIndex += 1) {
      const overlap = Math.max(
        0,
        Math.min(sourceEnd, sourceIndex + 1) - Math.max(sourceStart, sourceIndex),
      )
      weightedSample += (samples[sourceIndex] || 0) * overlap
      totalWeight += overlap
    }

    const sample = totalWeight > 0 ? weightedSample / totalWeight : 0
    const clamped = Math.max(-1, Math.min(1, sample))
    output[outputIndex] = clamped < 0 ? clamped * 32768 : clamped * 32767
  }

  return output
}
