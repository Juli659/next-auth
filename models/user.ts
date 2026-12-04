import mongoose, { Document, Model, Schema} from "mongoose";

interface IUser extends Document {
    email: string;
    password?: string;
    name: string;
    id: string;
}

const userSchema: Schema<IUser> = new mongoose.Schema({
    name: { 
        type: String, 
        required: true ,
    },
    email: { 
        type: String, 
        required: true, 
        unique: true 
    },
    password: { 
        type: String, 
        required: false 
    },
    
    
});

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', userSchema);

export default User;