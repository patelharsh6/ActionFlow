import 'dotenv/config'
import mongoose from 'mongoose'
import {app} from './app.js'
if(!process.env.MONGODB_URI || (process.env.JWT_SECRET?.length??0)<32) throw Error('Set MONGODB_URI and a JWT_SECRET of at least 32 characters')
await mongoose.connect(process.env.MONGODB_URI)
await Promise.all(Object.values(mongoose.models).map(m=>m.init()))
app.listen(Number(process.env.PORT||5000),'0.0.0.0',()=>console.log('ActionFlow API ready'))
