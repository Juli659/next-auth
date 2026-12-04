"use client";

import { Button } from '@/components/ui/button';
import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';

//react icons
import { FaGithub } from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';

const SignIn = () => {
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [pending, setPending] = useState(false);
    const router = useRouter();
    const [error, setError] = useState("");

   const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setError("");
  setPending(true);

  try {
    const res = await fetch("/api/auth/callback/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data?.error || "Invalid email or password");
      setPending(false);
      return;
    }

    toast.success("login was successful");
    setPending(false);
    window.location.assign("/");
  } catch {
    setError("Something went wrong. Please try again.");
    setPending(false);
  }
};

const handleProvider = (
    event: React.MouseEvent<HTMLButtonElement>,
    value:"github" | "google"
) =>{
    event.preventDefault();
    signIn(value, { callbackUrl: "/" });
}
    
    
    
    return ( <div className='h-full flex items-center justify-center bg-[#1b0918]'>
        <Card className='md:h-auto w-[80%] sm:w-[420px] p-4 sm:p-8'>
            <CardHeader>
                <CardTitle className='text-center'>
                    Sign in

                </CardTitle>
                <CardDescription className='text-sm text-center text-accent-foreground'>
                    Use email or service, to sign in
                </CardDescription>
            </CardHeader>
            {error && (
                    <div className='bg-destructive/15 p-3 rounded-md flex items-center 
                    gap-x-2 text-sm text-destructive mb-6'>

                        <TriangleAlert/>
                        <p>{error}</p>
                    </div>
                )}
            <CardContent className='px-2 sm:px-6'>
                <form onSubmit={handleSubmit} className='space-y-3'>
                    

                    <Input 
                    type='email' 
                    disabled={pending}
                    placeholder='Email' 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    />

                    <Input 
                    type='password' 
                    disabled={pending}
                    placeholder='Password' 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    />

                    
                    <Button
                    type="submit"
                    className='w-full'
                    size='lg'
                    disabled={pending}>
                        continue
                    </Button>


                </form>
                <Separator/>
                <div className='flex my-2 justify-evenly mx-auto items-center'>
                    <Button
                    disabled={false}
                    onClick={() => {}}
                    variant='outline'
                    size='lg'
                    className='bg-slate-300 hover:bg-slate-400 hover:scale-110'
                    >
                        <FcGoogle className='size-8 left-2.5 top-2.5' /> 
                    </Button>
                    <Button
                    disabled={false}
                    onClick={(e) => handleProvider(e, "github")}
                    variant='outline'
                    size='lg'
                    className='bg-slate-300 hover:bg-slate-400 hover:scale-110'
                    >
                        <FaGithub className='size-8 left-2.5 top-2.5' /> 
                    </Button>
                    </div>
                    <p className='text-center text-sm mt-2 text-muted-foreground'>
                        create a new account?
                        <Link href='/sign-up' className='text-sky-700 ml-4 hover:underline cursor-pointer'>
                            Sign up
                        </Link>
                    </p>
            </CardContent>
        </Card>
    </div> );
}
  
export default SignIn;