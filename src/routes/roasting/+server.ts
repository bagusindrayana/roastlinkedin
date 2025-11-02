import axios from 'axios';
import { error } from '@sveltejs/kit';
import { json } from "@sveltejs/kit";
import { RateLimiter } from 'sveltekit-rate-limiter/server';
import type { RequestHandler } from './$types';
import { OPENAI_PROXY_URL, OPENAI_MODEL, OPEN_AI_API_KEY,GEMINI_AI_KEY,GEMINI_MODEL } from '$env/static/private';
import OpenAI from 'openai';
import { dev } from '$app/environment';

import { GoogleGenerativeAI, GoogleGenerativeAIResponseError, HarmCategory, HarmBlockThreshold, GoogleGenerativeAIError } from "@google/generative-ai";

const limiter = new RateLimiter({
    // A rate is defined as [number, unit]
    IP: [15, 'm'], // IP address limiter
    IPUA: [10, 'm'], // IP + User Agent limiter
});


function infoIndo(biodata: any) {
    let info = "Nama : " + biodata.profile.name + " dengan biodata : ```" + JSON.stringify(biodata) + "```";

    return info;
}

function infoInggris(biodata: any) {
    let info = "Name : " + biodata.profile.name + " with bio : ```" + JSON.stringify(biodata) + "```";

    return info;
}

export const POST: RequestHandler = async (event) => {
    const allowedOrigins = ['https://roastlinkedin.vercel.app', 'roastlinkedin.vercel.app','roastlinkedin.my.id','https://roastlinkedin.my.id'];
    const origin = event.request.headers.get('origin');
    const headersCors: {
        'Access-Control-Allow-Methods': string;
        'Access-Control-Allow-Headers': string;
        'Access-Control-Allow-Origin'?: string;
    } = {
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    };

    if(dev){
        headersCors['Access-Control-Allow-Origin'] = '*';
    } else {
        if (!allowedOrigins.includes(origin ?? '')) {
            error(403, 'Forbidden');
        } else {
            headersCors['Access-Control-Allow-Origin'] = origin!;
        }
    }

    //limit request
    if (await limiter.isLimited(event)) {
        error(429);
    }

    const body = await event.request.json();
    const biodata = body.biodata;
    const language = body.language;
    try {
       
        let prompt = "berikan roasting singkat dengan kejam, menyindir, sarkas serta menyakitkan dalam bahasa gaul (lo/gue) dan ketawa (pakai emoticon jika perlu) untuk profile linkedin berikut : " + infoIndo(biodata) + ". (hanya berikan response dengan singkat dalam bahasa indonesia. jangan berikan pujian atau saran. dan kalau perlu suruh berhenti dari pekerjaanya sekarang dan sarankan pekerjaan lainnya)";
        if (language == "English") {
            prompt = "give a short, harsh and sarcasm roasting (use emoticon if needed) for the following linkedin profile  " + infoInggris(biodata) + ". (only give short response with english language. dont give praise or advice. and if needed suggest to quit current job and suggest another job)";
        }

        const safetySettings = [
            {
                category: HarmCategory.HARM_CATEGORY_HARASSMENT,
                threshold: HarmBlockThreshold.BLOCK_NONE,
            },
            {
                category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                threshold: HarmBlockThreshold.BLOCK_NONE,
            },
        ];

        //split coma and get one random key
        const geminiApiKeys = GEMINI_AI_KEY.split(",");
        if(geminiApiKeys.length == 0){
            const randomGeminiApiKey = geminiApiKeys[Math.floor(Math.random() * geminiApiKeys.length)];
            let genAI = new GoogleGenerativeAI(randomGeminiApiKey);
            const modelAi = genAI.getGenerativeModel({ model: GEMINI_MODEL, safetySettings });
            const result = await modelAi.generateContent(prompt);
            const response = await result.response;


            return json({
                roasting: response.text(),
                biodata: biodata
            }, {
                headers: headersCors
            });
        }

        const apiKeys = OPEN_AI_API_KEY.split(",");
        const randomapiKey = apiKeys[Math.floor(Math.random() * apiKeys.length)];
        const client = new OpenAI({
            apiKey: OPEN_AI_API_KEY != "NULL" ? randomapiKey : "",
            baseURL: OPENAI_PROXY_URL ?? 'https://api.openai.com',
        });

        const chatCompletion = await client.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: OPENAI_MODEL ?? 'gpt-4o-mini',
        });
        const data = chatCompletion.choices[0];

        
        // kalau mau pakei api gratisan
        // const url = "https://api.nyxs.pw/ai/gpt4?text=" + prompt;
        // const response = await fetch(url);
        // const data = await response.json();
        // data.text


        return json({
            roasting: data.message.content,
            biodata: biodata
        },{
            headers: headersCors
        });

    } catch (error: any) {
        if (axios.isAxiosError(error)) {
            return json({
                error: error.response?.data,
            }, { status: error.response?.status });
        }
        console.log(error);
        return json({
            error: error.message,
        }, { status: 500 });
    }
}