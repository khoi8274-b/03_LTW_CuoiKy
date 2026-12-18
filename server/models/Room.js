import mongoose from "mongoose";

const roomSchema = new mongoose.Schema(
  {
    houseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BoardingHouse",
      default: null,
    },
    roomNumber: {
      type: String,
      trim: true,
    },
    name: {
      type: String,
      trim: true,
    },
    floor: {
      type: Number,
      default: 1,
      min: 1,
    },
    area: {
      type: Number,
      default: 20,
      min: 1,
    },
    maxOccupants: {
      type: Number,
      default: 2,
      min: 1,
    },
    price: {
      type: Number,
      required: [true, "Giá thuê phòng không được để trống"],
      min: 0,
    },
    status: {
      type: String,
      enum: [
        "Trống",
        "Đang thuê",
        "Đang sửa",
        "available",
        "rented",
        "occupied",
        "maintenance",
      ],
      default: "Trống",
    },
    amenities: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

// Tự động đồng bộ roomNumber và name trước khi kiểm tra dữ liệu
roomSchema.pre("validate", function () {
  if (this.roomNumber && !this.name) {
    this.name = this.roomNumber;
  } else if (this.name && !this.roomNumber) {
    this.roomNumber = this.name;
  }
});

const Room = mongoose.models.Room || mongoose.model("Room", roomSchema);
export default Room;