import * as dotenv from 'dotenv'
dotenv.config()

import Koa from 'koa'

import RouteController from './controllers/router'

const app = new Koa()

// prettier-ignore
app.use(RouteController.routes())
	.use(RouteController.allowedMethods())

const port = Number(process.env.PORT)
app.listen(port, () => {
	console.log(`Koa is listening ${port} port`)
	console.log(`App url: http://localhost:${port}/`)
})
