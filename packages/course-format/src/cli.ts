#!/usr/bin/env node
// course-format validate <dir>: print every error, exit 1 if there are any,
// 0 if the package is valid, 2 on a usage mistake.
import { validatePackage } from './validate.ts'

const [command, dir, ...rest] = process.argv.slice(2)
if (command !== 'validate' || dir === undefined || rest.length > 0) {
  console.error('usage: course-format validate <dir>')
  process.exit(2)
}

const errors = validatePackage(dir)
for (const e of errors) {
  const where = e.pointer === '' ? e.file || '.' : `${e.file}#${e.pointer}`
  console.log(`${where}: ${e.message} [${e.rule}]`)
}
if (errors.length > 0) {
  console.log(`${errors.length} error${errors.length === 1 ? '' : 's'} in ${dir}`)
  process.exitCode = 1
} else {
  console.log(`ok: ${dir} is a valid course package`)
}
