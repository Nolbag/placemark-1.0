import Mongoose from "mongoose";

const { Schema } = Mongoose;

const imageSchema = new Schema(
  {
    url: String,
    publicId: String,
  },
  { _id: false }
);

const trailSchema = new Schema({
  name: String,
  img: [imageSchema],
  category: {
    type: String,
    enum: ["Woodland/Forest", "Hill/Mountain", "Lakeside/Riverside", "Bog/Moorland", "Countryside/Farmland", "Urban/Park", "Mixed/Other"],
  },
  format: String,
  difficulty: String,
  location: String,
  latitude: Number,
  longitude: Number,
  distance: Number,
  duration: Number,
  userid: {
    type: Schema.Types.ObjectId,
    ref: "User",
  },
});

export const Trail = Mongoose.model("Trail", trailSchema);
