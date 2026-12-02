import { Injectable, PipeTransform } from "@nestjs/common";

import { readId } from "./http.util.js";

@Injectable()
export class IdParamPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    return readId(value, "ID");
  }
}
