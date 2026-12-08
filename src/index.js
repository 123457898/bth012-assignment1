import { askQuestion, noMoreQuestions } from './askQuestion.js'
import { runCli } from './cli.js'
import { createShop } from './shop.js'

export async function main () {
  const shop = createShop()

  try {
    await runCli({ shop, askQuestion })
  } finally {
    noMoreQuestions()
  }
}

main().catch((error) => {
  console.error('Unexpected error:', error)
  process.exitCode = 1
})
