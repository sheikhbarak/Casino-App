import { randomBytes } from 'crypto'

/**
 * Generates a cryptographically secure random integer between 0 (inclusive) and max (exclusive)
 * Uses rejection sampling to ensure uniform distribution
 * @param max - The upper bound (exclusive)
 * @returns A random integer between 0 and max-1
 */
export function secureRandomInt(max: number): number {
  if (max <= 0 || !Number.isInteger(max)) {
    throw new Error('max must be a positive integer')
  }
  
  // Calculate the number of bytes needed
  const bytesNeeded = Math.ceil(Math.log2(max) / 8)
  const maxValue = Math.pow(256, bytesNeeded)
  const threshold = maxValue - (maxValue % max)
  
  let randomValue: number
  do {
    // Generate random bytes
    const buffer = randomBytes(bytesNeeded)
    
    // Convert bytes to integer
    randomValue = 0
    for (let i = 0; i < bytesNeeded; i++) {
      randomValue = (randomValue << 8) + buffer[i]
    }
  } while (randomValue >= threshold) // Rejection sampling for uniform distribution
  
  return randomValue % max
}

/**
 * Generates a cryptographically secure random float between 0 (inclusive) and 1 (exclusive)
 * @returns A random float between 0 and 1
 */
export function secureRandomFloat(): number {
  // Use 32 bits for precision (similar to Math.random())
  const buffer = randomBytes(4)
  const randomInt = buffer.readUInt32BE(0)
  return randomInt / 0x100000000 // Divide by 2^32
}

/**
 * Selects a random element from an array using cryptographically secure randomness
 * @param array - The array to select from
 * @returns A random element from the array
 */
export function secureRandomChoice<T>(array: T[]): T {
  if (array.length === 0) {
    throw new Error('Array cannot be empty')
  }
  const index = secureRandomInt(array.length)
  return array[index]
}

/**
 * Generates a cryptographically secure seed for deterministic random sequences
 * @returns A 32-byte hex string that can be used as a seed
 */
export function generateSecureSeed(): string {
  return randomBytes(32).toString('hex')
}