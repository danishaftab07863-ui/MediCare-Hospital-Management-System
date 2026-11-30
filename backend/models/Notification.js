
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        type: {
            type: String,
            enum: [
                "appointment",
                "prescription",
                "billing",
                "system"
            ],
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120
        },

        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 300
        },

        link: {
            type: String,
            default: "",
            maxlength: 200,
            validate: {
                validator: function (value) {
                    if (!value) return true;

                    return (
                        value.startsWith("/") &&
                        !value.startsWith("//") &&
                        !value.includes("\\") &&
                        !/[\r\n]/.test(value)
                    );
                },
                message: "Notification link must be a safe internal path."
            }
        },

        isRead: {
            type: Boolean,
            default: false,
            index: true
        },

        readAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

notificationSchema.index({
    recipient: 1,
    createdAt: -1
});

notificationSchema.index({
    recipient: 1,
    isRead: 1,
    createdAt: -1
});

export default mongoose.model(
    "Notification",
    notificationSchema
);
