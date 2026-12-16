import {generate} from './generate.mjs'
generate(process.argv[2]??'data',Number(process.argv[3]??271828),process.argv[4])
