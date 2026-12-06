"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send, Sparkles } from "lucide-react";
import { DEMO_DEFAULTS, type DemoContent } from "@/components/landing/schemas";

export function Demo(props: Partial<DemoContent> = {}) {
  const { heading, subtitle, greeting, placeholder, sampleReply } = {
    ...DEMO_DEFAULTS,
    ...props,
  };
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([
    { role: "assistant", content: greeting },
  ]);

  const handleSend = () => {
    if (!message.trim()) return;

    setMessages((prev) => [
      ...prev,
      { role: "user", content: message },
      { role: "assistant", content: sampleReply },
    ]);
    setMessage("");
  };

  return (
    <section className="py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h2>
          <p className="mt-4 text-lg text-muted-foreground">{subtitle}</p>
        </div>

        <div className="mx-auto mt-12 max-w-2xl">
          <Card>
            <CardContent className="p-0">
              <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                  AI Tutor
                </span>
                <Badge variant="secondary">Curated sample</Badge>
              </div>
              <div className="h-80 overflow-y-auto p-6 space-y-4" aria-live="polite">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] min-w-0 break-words rounded-lg px-4 py-2 ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t p-4">
                <div className="flex gap-2">
                  <Input
                    aria-label="Ask the AI tutor a question"
                    placeholder={placeholder}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  />
                  <Button size="icon" aria-label="Send message" onClick={handleSend}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  This is a curated example to show the tutor&rsquo;s style — not a live AI session.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
