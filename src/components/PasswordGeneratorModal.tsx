import React from 'react';
import { PASSWORD_GENERATION_ALGORITHM, PasswordOptions, PasswordStrength } from '../password';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Checkbox } from './ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';

type PasswordGeneratorModalProps = {
  visible: boolean;
  options: PasswordOptions;
  generatedPassword: string;
  passwordStrength: PasswordStrength | null;
  setGeneratorOptions: (options: PasswordOptions) => void;
  generateNewPassword: () => void;
  useGeneratedPassword: () => void;
  close: () => void;
  useActionLabel?: string;
  description?: string;
};

const PasswordGeneratorModal: React.FC<PasswordGeneratorModalProps> = ({
  visible,
  options,
  generatedPassword,
  passwordStrength,
  setGeneratorOptions,
  generateNewPassword,
  useGeneratedPassword,
  close,
  useActionLabel = 'Copy & Use Password',
  description = 'Create a strong password and copy it back into the vault.'
}) => {
  return (
    <Dialog open={visible} onOpenChange={close}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Password Generator</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium">
              Length: {options.length}
            </label>
            <input
              type="range"
              min="8"
              max="512"
              value={options.length}
              onChange={(e) => setGeneratorOptions({ ...options, length: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="lowercase"
                checked={options.includeLowercase}
                onCheckedChange={(checked) => setGeneratorOptions({ ...options, includeLowercase: checked as boolean })}
              />
              <label htmlFor="lowercase" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Lowercase (a-z)
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="uppercase"
                checked={options.includeUppercase}
                onCheckedChange={(checked) => setGeneratorOptions({ ...options, includeUppercase: checked as boolean })}
              />
              <label htmlFor="uppercase" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Uppercase (A-Z)
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="numbers"
                checked={options.includeNumbers}
                onCheckedChange={(checked) => setGeneratorOptions({ ...options, includeNumbers: checked as boolean })}
              />
              <label htmlFor="numbers" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Numbers (0-9)
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="symbols"
                checked={options.includeSymbols}
                onCheckedChange={(checked) => setGeneratorOptions({ ...options, includeSymbols: checked as boolean })}
              />
              <label htmlFor="symbols" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Symbols (!@#$%^&*)
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="exclude-similar"
                checked={options.excludeSimilar}
                onCheckedChange={(checked) => setGeneratorOptions({ ...options, excludeSimilar: checked as boolean })}
              />
              <label htmlFor="exclude-similar" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Exclude similar chars (i,l,1,L,o,0,O)
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="exclude-ambiguous"
                checked={options.excludeAmbiguous}
                onCheckedChange={(checked) => setGeneratorOptions({ ...options, excludeAmbiguous: checked as boolean })}
              />
              <label htmlFor="exclude-ambiguous" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Exclude ambiguous chars ({"{ } [ ] ( ) / \\ ' \" ` ~ , ; : . < >"})
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex space-x-2">
            <Input
              type="text"
              value={generatedPassword}
              readOnly
              placeholder="Click Generate to create password"
              className="flex-1"
            />
            <Button onClick={generateNewPassword} variant="outline">
              Generate
            </Button>
          </div>
        </div>

        {passwordStrength && (
          <div className="space-y-3">
            <div className="space-y-2">
              <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    passwordStrength.score === 0 ? 'bg-red-500 w-1/5' :
                    passwordStrength.score === 1 ? 'bg-orange-500 w-2/5' :
                    passwordStrength.score === 2 ? 'bg-yellow-500 w-3/5' :
                    passwordStrength.score === 3 ? 'bg-blue-500 w-4/5' :
                    'bg-green-500 w-full'
                  }`}
                ></div>
              </div>
              <div className="flex justify-between text-sm">
                <span className="font-medium">
                  {['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'][passwordStrength.score]}
                </span>
                <span className="text-muted-foreground">
                  {passwordStrength.entropy} bits
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                Crack time: {passwordStrength.crackTime}
              </div>
            </div>
            {passwordStrength.feedback.length > 0 && (
              <ul className="space-y-1">
                {passwordStrength.feedback.map((item, idx) => (
                  <li key={idx} className="text-sm text-muted-foreground flex items-start">
                    <span className="mr-2">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Algorithm: {PASSWORD_GENERATION_ALGORITHM}
        </p>

        <DialogFooter>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button onClick={useGeneratedPassword} disabled={!generatedPassword}>
            {useActionLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PasswordGeneratorModal;
