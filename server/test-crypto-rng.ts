import { secureRandomInt, secureRandomFloat, secureRandomChoice } from './crypto-utils'

/**
 * Test script to verify the cryptographically secure random number generator
 * has proper distribution and fairness
 */

function testSecureRandomInt() {
  console.log('Testing secureRandomInt distribution...')
  const iterations = 100000
  const max = 10
  const counts = new Array(max).fill(0)
  
  for (let i = 0; i < iterations; i++) {
    const value = secureRandomInt(max)
    counts[value]++
  }
  
  const expected = iterations / max
  const tolerance = expected * 0.05 // 5% tolerance
  
  console.log('Expected count per value:', expected)
  console.log('Tolerance (±5%):', tolerance)
  console.log('Results:')
  
  let allWithinTolerance = true
  for (let i = 0; i < max; i++) {
    const deviation = Math.abs(counts[i] - expected)
    const withinTolerance = deviation <= tolerance
    allWithinTolerance = allWithinTolerance && withinTolerance
    
    console.log(`  Value ${i}: ${counts[i]} (deviation: ${deviation.toFixed(1)}, ${withinTolerance ? 'PASS' : 'FAIL'})`)
  }
  
  console.log(`Overall result: ${allWithinTolerance ? 'PASS' : 'FAIL'}\n`)
  return allWithinTolerance
}

function testSecureRandomFloat() {
  console.log('Testing secureRandomFloat distribution...')
  const iterations = 100000
  const buckets = 10
  const counts = new Array(buckets).fill(0)
  
  for (let i = 0; i < iterations; i++) {
    const value = secureRandomFloat()
    const bucket = Math.floor(value * buckets)
    counts[bucket]++
  }
  
  const expected = iterations / buckets
  const tolerance = expected * 0.05 // 5% tolerance
  
  console.log('Expected count per bucket:', expected)
  console.log('Tolerance (±5%):', tolerance)
  console.log('Results:')
  
  let allWithinTolerance = true
  for (let i = 0; i < buckets; i++) {
    const deviation = Math.abs(counts[i] - expected)
    const withinTolerance = deviation <= tolerance
    allWithinTolerance = allWithinTolerance && withinTolerance
    
    const rangeStart = (i / buckets).toFixed(1)
    const rangeEnd = ((i + 1) / buckets).toFixed(1)
    console.log(`  Range [${rangeStart}, ${rangeEnd}): ${counts[i]} (deviation: ${deviation.toFixed(1)}, ${withinTolerance ? 'PASS' : 'FAIL'})`)
  }
  
  console.log(`Overall result: ${allWithinTolerance ? 'PASS' : 'FAIL'}\n`)
  return allWithinTolerance
}

function testSecureRandomChoice() {
  console.log('Testing secureRandomChoice distribution...')
  const iterations = 100000
  const symbols = ['🍎', '🍊', '🍋', '🍇', '🍒', '⭐', '💎', '🔔']
  const counts: { [key: string]: number } = {}
  
  // Initialize counts
  symbols.forEach(symbol => counts[symbol] = 0)
  
  for (let i = 0; i < iterations; i++) {
    const choice = secureRandomChoice(symbols)
    counts[choice]++
  }
  
  const expected = iterations / symbols.length
  const tolerance = expected * 0.05 // 5% tolerance
  
  console.log('Expected count per symbol:', expected)
  console.log('Tolerance (±5%):', tolerance)
  console.log('Results:')
  
  let allWithinTolerance = true
  symbols.forEach(symbol => {
    const count = counts[symbol]
    const deviation = Math.abs(count - expected)
    const withinTolerance = deviation <= tolerance
    allWithinTolerance = allWithinTolerance && withinTolerance
    
    console.log(`  Symbol ${symbol}: ${count} (deviation: ${deviation.toFixed(1)}, ${withinTolerance ? 'PASS' : 'FAIL'})`)
  })
  
  console.log(`Overall result: ${allWithinTolerance ? 'PASS' : 'FAIL'}\n`)
  return allWithinTolerance
}

function runAllTests() {
  console.log('=== Cryptographically Secure Random Number Generator Tests ===\n')
  
  const test1 = testSecureRandomInt()
  const test2 = testSecureRandomFloat()
  const test3 = testSecureRandomChoice()
  
  console.log('=== Summary ===')
  console.log(`secureRandomInt: ${test1 ? 'PASS' : 'FAIL'}`)
  console.log(`secureRandomFloat: ${test2 ? 'PASS' : 'FAIL'}`)
  console.log(`secureRandomChoice: ${test3 ? 'PASS' : 'FAIL'}`)
  console.log(`Overall: ${test1 && test2 && test3 ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED'}`)
  
  return test1 && test2 && test3
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests()
}

export { runAllTests }