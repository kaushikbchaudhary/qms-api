import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectToMongo } from '../config/mongoClient';
import User from '../models/userModal';

dotenv.config();

const SEARCH_FIELDS = ['firstName', 'middleName', 'lastName', 'emailId', 'contact', 'organization'] as const;

const normalizeValue = (value: unknown): string => {
    if (typeof value !== 'string') {
        return '';
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return '';
    }

    return trimmed.toLowerCase();
};

const buildSearchTextFromUser = (user: any): string => {
    const parts = SEARCH_FIELDS.map((field) => normalizeValue(user.get?.(field) ?? user[field])).filter(Boolean);
    return parts.join(' ');
};

async function main(): Promise<void> {
    if (!process.env.MONGO_URI) {
        console.error('MONGO_URI is not defined. Add it to your environment or .env file.');
        process.exit(1);
    }

    try {
        await connectToMongo();

        const users = await User.find({});
        const operations = [];
        let unchanged = 0;

        for (const user of users) {
            const searchText = buildSearchTextFromUser(user);

            if (user.searchText === searchText) {
                unchanged += 1;
                continue;
            }

            operations.push({
                updateOne: {
                    filter: { _id: user._id },
                    update: { $set: { searchText } },
                },
            });
        }

        if (operations.length > 0) {
            const result = await User.bulkWrite(operations);
            console.log(`Updated search text for ${result.modifiedCount ?? 0} users. ${unchanged} users already up to date.`);
        } else {
            console.log(`All ${unchanged} users already had up-to-date search text.`);
        }
    } catch (error) {
        console.error('Failed to rebuild user search index:', (error as Error).message);
        process.exitCode = 1;
    } finally {
        await mongoose.connection.close();
    }
}

main().catch((error) => {
    console.error('Unhandled error while rebuilding user search index:', error);
    process.exit(1);
});
